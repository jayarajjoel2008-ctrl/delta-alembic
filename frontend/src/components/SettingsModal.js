export function renderSettingsModal(
  container,
  { open, settings, muted, onUpdateSettings, onToggleMute, onClose }
) {
  if (!open) {
    container.innerHTML = '';
    return;
  }

  const crtEnabled = Boolean(settings?.crtEnabled);
  const scanPct = Math.round((settings?.crtScanlineIntensity ?? 0.48) * 100);
  const bloomPct = Math.round((settings?.crtBloomIntensity ?? 0.42) * 100);

  container.innerHTML = `
    <div
      class="fixed inset-0 z-40 flex items-center justify-center p-4"
      style="background-color: rgba(7, 12, 17, 0.82)"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
    >
      <div class="w-full max-w-md rounded-lg border border-[#8E7447] bg-[#131E27] shadow-[0_24px_64px_rgba(0,0,0,0.72)] overflow-hidden animate-modal-enter">
        <header class="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#263643] bg-[#0F1921]">
          <div>
            <h2 id="settings-modal-title" class="font-display text-2xl font-bold text-[#F4EBD9] tracking-wide">
              Settings
            </h2>
            <p class="text-xs text-[#9BB0BD] mt-0.5">
              Display post-processing &amp; audio synthesis options
            </p>
          </div>
          <button
            type="button"
            data-settings-close="true"
            aria-label="Close settings"
            class="px-3 py-1.5 rounded border border-[#445968] bg-[#182530] hover:bg-[#233442] text-xs font-semibold uppercase tracking-wider text-[#E5DEC9] transition-colors cursor-pointer"
          >
            Done
          </button>
        </header>

        <div class="p-5 flex flex-col gap-4">
          <div class="rounded-md border ${crtEnabled ? 'border-[#C9A463] bg-[#16232D]' : 'border-[#293A47] bg-[#0F1921]'} p-3.5 transition-colors">
            <div class="flex items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-semibold text-[#F4EBD9]">Retro CRT &amp; Phosphor Bloom</span>
                  <span
                    class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                      crtEnabled
                        ? 'bg-[#3B2E12] text-[#F4D078] border border-[#7B6124]'
                        : 'bg-[#17222B] text-[#8396A3] border border-[#2B3B47]'
                    }"
                  >${crtEnabled ? 'Active' : 'Off'}</span>
                </div>
                <p class="text-xs text-[#96AAB7] mt-1 leading-relaxed">
                  Applies arcade CRT scanlines, subpixel grille, and phase-tinted phosphor bloom glow.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked="${crtEnabled ? 'true' : 'false'}"
                data-settings-crt-toggle="true"
                data-testid="settings-crt-toggle"
                class="relative w-12 h-6 rounded-full border transition-colors cursor-pointer shrink-0 ${
                  crtEnabled
                    ? 'bg-[#2C7888] border-[#84EEFA]'
                    : 'bg-[#16212A] border-[#3E515E]'
                }"
              >
                <span
                  class="block w-4 h-4 rounded-full transition-transform ${
                    crtEnabled ? 'translate-x-6 bg-[#FFF5DF]' : 'translate-x-1 bg-[#8A9CA8]'
                  }"
                ></span>
              </button>
            </div>

            <div class="mt-3 pt-3 border-t border-[#22323D] flex flex-col gap-2.5 ${crtEnabled ? '' : 'opacity-50 pointer-events-none'}">
              <label class="flex items-center justify-between gap-3 text-xs">
                <span class="text-[#C8D4DC] font-medium">Scanline Density</span>
                <div class="flex items-center gap-2">
                  <input
                    type="range"
                    min="15"
                    max="100"
                    step="5"
                    value="${scanPct}"
                    data-settings-scanline-range="true"
                    class="w-28 accent-[#DEB972] cursor-pointer"
                  />
                  <span class="font-mono-tabular text-[11px] text-[#F4EBD9] w-9 text-right">${scanPct}%</span>
                </div>
              </label>

              <label class="flex items-center justify-between gap-3 text-xs">
                <span class="text-[#C8D4DC] font-medium">Phosphor Bloom</span>
                <div class="flex items-center gap-2">
                  <input
                    type="range"
                    min="15"
                    max="100"
                    step="5"
                    value="${bloomPct}"
                    data-settings-bloom-range="true"
                    class="w-28 accent-[#84EEFA] cursor-pointer"
                  />
                  <span class="font-mono-tabular text-[11px] text-[#F4EBD9] w-9 text-right">${bloomPct}%</span>
                </div>
              </label>
            </div>
          </div>

          <div class="rounded-md border border-[#293A47] bg-[#0F1921] p-3.5 flex items-center justify-between gap-3">
            <div>
              <div class="text-sm font-semibold text-[#F4EBD9]">Audio Synthesis</div>
              <p class="text-xs text-[#96AAB7] mt-0.5">
                Phase resonance chimes, harmonic condensation hum &amp; SFX [M]
              </p>
            </div>
            <button
              type="button"
              data-settings-mute-toggle="true"
              data-testid="settings-mute-toggle"
              class="px-3 py-1.5 rounded border text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                muted
                  ? 'border-[#7D3A34] bg-[#2D1817] text-[#FFACA3]'
                  : 'border-[#2D6775] bg-[#132E38] text-[#84EEFA]'
              }"
            >
              ${muted ? 'Muted' : 'Enabled'}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('[data-settings-close]')?.addEventListener('click', (e) => {
    e.currentTarget.blur();
    onClose();
  });

  container.querySelector('[data-settings-crt-toggle]')?.addEventListener('click', () => {
    onUpdateSettings({
      ...settings,
      crtEnabled: !crtEnabled,
    });
  });

  container.querySelector('[data-settings-scanline-range]')?.addEventListener('input', (e) => {
    const val = Number(e.currentTarget.value) / 100;
    onUpdateSettings({
      ...settings,
      crtScanlineIntensity: val,
    });
  });

  container.querySelector('[data-settings-bloom-range]')?.addEventListener('input', (e) => {
    const val = Number(e.currentTarget.value) / 100;
    onUpdateSettings({
      ...settings,
      crtBloomIntensity: val,
    });
  });

  container.querySelector('[data-settings-mute-toggle]')?.addEventListener('click', () => {
    onToggleMute();
  });
}
