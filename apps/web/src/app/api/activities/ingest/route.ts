import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PRIVACY_RADIUS_LIMITS } from '@/domain/athlete/anamnesis';
import { createActivityIngestion } from '@/integrations/ingestion/pipeline';
import { recalculateAthletePersonalRecords } from '@/modules/progress/service';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const maxDuration = 60;

function simplifyGeoJsonToLatLng(
  coords: ReadonlyArray<readonly [number, number]> | undefined,
  maxPoints = 120,
): [number, number][] | null {
  if (!coords || coords.length < 2) return null;
  const total = coords.length;
  if (total <= maxPoints) {
    return coords.map(([lng, lat]) => [Number(lat.toFixed(6)), Number(lng.toFixed(6))]);
  }
  const out: [number, number][] = [];
  const step = (total - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    const idx = i === maxPoints - 1 ? total - 1 : Math.round(i * step);
    const [lng, lat] = coords[idx]!;
    out.push([Number(lat.toFixed(6)), Number(lng.toFixed(6))]);
  }
  return out;
}

const ingestBodySchema = z.object({
  storagePath: z.string().min(10).max(300),
  fileKind: z.enum(['fit', 'gpx']),
  fallbackDurationS: z.number().int().positive().optional(),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.json({ ok: false, message: 'Não autenticado.' }, { status: 401 });
  }

  const raw = await request.json().catch(() => null);
  const parsed = ingestBodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: 'Requisição inválida.' }, { status: 400 });
  }

  const { data: membership } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ ok: false, message: 'Assessoria não encontrada.' }, { status: 403 });
  }

  const orgId = String(membership.org_id);
  const athleteId = authData.user.id;
  const expectedPrefix = `${orgId}/${athleteId}/`;
  if (!parsed.data.storagePath.startsWith(expectedPrefix)) {
    return NextResponse.json({ ok: false, message: 'Caminho de arquivo não autorizado.' }, { status: 403 });
  }

  let ingestedStartedAtIso = new Date().toISOString();

  const ingestion = createActivityIngestion({
    async downloadFile(storagePath) {
      const { data, error } = await supabase.storage
        .from('activity-files')
        .download(storagePath);
      if (error || !data) throw new Error('STORAGE_DOWNLOAD_FAILED');
      return new Uint8Array(await data.arrayBuffer());
    },
    async getAthletePrivacyRadiusM(id) {
      const { data } = await supabase
        .from('profiles')
        .select('privacy_radius_m')
        .eq('id', id)
        .maybeSingle();
      return Number(data?.privacy_radius_m ?? PRIVACY_RADIUS_LIMITS.defaultM);
    },
    async findByFileHash(id, fileHash) {
      const { data } = await supabase
        .from('activities')
        .select('id')
        .eq('athlete_id', id)
        .eq('file_hash', fileHash)
        .maybeSingle();
      return data ? String(data.id) : null;
    },
    async insertActivity(record) {
      ingestedStartedAtIso = record.startedAtIso;
      const { data, error } = await supabase
        .from('activities')
        .insert({
          org_id: record.orgId,
          athlete_id: record.athleteId,
          source: 'fit_upload',
          file_hash: record.fileHash,
          raw_file_path: record.rawFilePath,
          started_at: record.startedAtIso,
          distance_m: record.distanceM,
          duration_s: record.durationS,
          avg_pace_s_km: record.avgPaceSecPerKm,
          avg_hr: record.avgHr,
          elevation_gain_m: record.elevationGainM,
          best_efforts: record.bestEfforts,
          route_geojson: record.routeGeoJson,
        })
        .select('id')
        .single();
      if (error || !data) throw new Error('ACTIVITY_INSERT_FAILED');
      return String(data.id);
    },
  });

  try {
    const result = await ingestion.ingest({
      orgId,
      athleteId,
      storagePath: parsed.data.storagePath,
      fileKind: parsed.data.fileKind,
      fallbackDurationS: parsed.data.fallbackDurationS,
    });
    if (result.status === 'duplicate') {
      return NextResponse.json(
        { ok: false, code: 'DUPLICATE_ACTIVITY', message: 'Este arquivo já foi importado anteriormente.' },
        { status: 409 },
      );
    }
    await recalculateAthletePersonalRecords(orgId, athleteId).catch(() => undefined);

    const routePoints = simplifyGeoJsonToLatLng(result.activity.routeGeoJson?.coordinates, 120);
    await supabase
      .from('feed_posts')
      .insert({
        org_id: orgId,
        athlete_id: athleteId,
        distance_m: result.activity.distanceM,
        duration_s: result.activity.durationS,
        avg_hr: result.activity.avgHr,
        performed_at: ingestedStartedAtIso,
        route_points: routePoints,
      })
      .then(() => undefined, () => undefined);

    return NextResponse.json({ ok: true, activity: result.activity }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg.startsWith('CORRUPTED_FILE') || msg.startsWith('MISSING_DURATION')) {
      return NextResponse.json({ ok: false, message: msg.split(': ')[1] ?? msg }, { status: 422 });
    }
    return NextResponse.json(
      { ok: false, message: 'Não foi possível processar o arquivo da corrida.' },
      { status: 500 },
    );
  }
}
