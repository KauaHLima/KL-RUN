'use client';

import messages from '@/messages/pt-BR.json';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen items-center justify-center bg-[#F4F6F3] p-4 text-[#101820]">
        <main role="alert" className="max-w-md rounded-xl border border-[#D0D7CE] bg-white p-6">
          <h1 className="text-lg font-bold text-[#D9482B]">
            {messages.common.errorTitle}
          </h1>
          <p className="mt-2 text-sm text-[#46535F]">{messages.common.errorDescription}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-lg bg-[#0E5A64] px-4 py-2 text-sm font-semibold text-white"
          >
            {messages.common.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
