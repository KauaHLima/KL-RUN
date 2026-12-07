import { describe, expect, it } from 'vitest';
import { createActivityIngestion, type IngestionGateway } from './pipeline';

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1"><trk><trkseg>
  <trkpt lat="-23.5500" lon="-46.6300"><ele>750</ele><time>2026-12-07T09:00:00Z</time></trkpt>
  <trkpt lat="-23.5540" lon="-46.6300"><ele>755</ele><time>2026-12-07T09:02:00Z</time></trkpt>
  <trkpt lat="-23.5580" lon="-46.6300"><ele>760</ele><time>2026-12-07T09:04:00Z</time></trkpt>
  <trkpt lat="-23.5620" lon="-46.6300"><ele>762</ele><time>2026-12-07T09:06:00Z</time></trkpt>
</trkseg></trk></gpx>`;

const SAMPLE_GPX_NO_TIME = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1"><trk><trkseg>
  <trkpt lat="-23.5500" lon="-46.6300"></trkpt>
  <trkpt lat="-23.5550" lon="-46.6300"></trkpt>
</trkseg></trk></gpx>`;

function createMockGateway(bytes: Uint8Array) {
  const byHash = new Map<string, string>();
  let seq = 1;

  const gateway: IngestionGateway = {
    async downloadFile() {
      return bytes;
    },
    async getAthletePrivacyRadiusM() {
      return 300;
    },
    async findByFileHash(_athleteId, fileHash) {
      return byHash.get(fileHash) ?? null;
    },
    async insertActivity(record) {
      const id = `act-${seq++}`;
      byHash.set(record.fileHash, id);
      return id;
    },
  };
  return { gateway, byHash };
}

describe('ActivityIngestion pipeline', () => {
  it('ingests GPX, trims privacy radius and rejects duplicate by SHA-256 file_hash', async () => {
    const bytes = new TextEncoder().encode(SAMPLE_GPX);
    const { gateway } = createMockGateway(bytes);
    const ingestion = createActivityIngestion(gateway);

    const first = await ingestion.ingest({
      orgId: 'org-1',
      athleteId: 'ath-1',
      storagePath: 'org-1/ath-1/run.gpx',
      fileKind: 'gpx',
    });
    expect(first.status).toBe('ready');
    if (first.status === 'ready') {
      expect(first.activity.durationS).toBe(360);
      expect(first.activity.distanceM).toBeGreaterThan(1200);
      expect(first.activity.routeGeoJson?.coordinates.length).toBe(2);
    }

    const second = await ingestion.ingest({
      orgId: 'org-1',
      athleteId: 'ath-1',
      storagePath: 'org-1/ath-1/run-copy.gpx',
      fileKind: 'gpx',
    });
    expect(second.status).toBe('duplicate');
  });

  it('rejects corrupted FIT binary and GPX without timestamps when no fallback duration', async () => {
    const badFit = createActivityIngestion(createMockGateway(new Uint8Array([1, 2, 3, 4])).gateway);
    await expect(
      badFit.ingest({
        orgId: 'org-1',
        athleteId: 'ath-1',
        storagePath: 'org-1/ath-1/bad.fit',
        fileKind: 'fit',
      }),
    ).rejects.toThrow(/CORRUPTED_FILE/);

    const noTimeGpx = createActivityIngestion(
      createMockGateway(new TextEncoder().encode(SAMPLE_GPX_NO_TIME)).gateway,
    );
    await expect(
      noTimeGpx.ingest({
        orgId: 'org-1',
        athleteId: 'ath-1',
        storagePath: 'org-1/ath-1/no-time.gpx',
        fileKind: 'gpx',
      }),
    ).rejects.toThrow(/MISSING_DURATION/);
  });
});
