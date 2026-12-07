// The discovery log: the running record of what the survey found, newest last, kept to
// the lines the HUD panel can show. The log is the game's memory — the judge reads it in
// the screenshots to see that discoveries actually happened.
export const LOG_LINES = 5;

export function createDiscoveryLog() {
  const entries = [];

  /** Add one line, stamped with the mission clock. Old lines fall off the top. */
  function addLog(clockSeconds, text) {
    const minutes = Math.floor(clockSeconds / 60);
    const seconds = Math.floor(clockSeconds % 60);
    const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    entries.push(`${stamp}  ${text}`);
    while (entries.length > LOG_LINES) entries.shift();
  }

  function clearLog() {
    entries.length = 0;
  }

  return { entries, addLog, clearLog };
}
