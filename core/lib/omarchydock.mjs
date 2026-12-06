// Omarchy's own dock is turned off while Glass Dock runs, so the two never
// show at once. On load the plugin records the Omarchy dock's visibility in a
// state file and sets it to "off"; when the plugin is disabled or removed it
// puts the recorded value back. A shell restart unloads the plugin too, but
// leaves it enabled, so nothing is restored then. core/OmarchyDock.qml runs
// these commands.

const SCRIPT_ARGV0 = "glassdock-omarchy-dock"

// The shell writes shell.json from its own copy right after it loads or
// unloads a plugin it enabled or disabled; acting before that write lands
// would be undone by it. Both commands wait this long first.
export const SETTLE_SECONDS = 1

/** Where the Omarchy dock's visibility from before Glass Dock is kept. */
export function stateFile(env) {
  const base = env.XDG_STATE_HOME || `${env.HOME}/.local/state`
  return `${base}/glassdock/omarchy-dock-visibility`
}

/**
 * Turn the Omarchy dock off. Records its visibility first, unless it is
 * already off: then an earlier load recorded it (or the user turned it off
 * themselves), and the file keeps whatever it holds.
 */
export function hideCommand(file) {
  const script = [
    `sleep ${SETTLE_SECONDS}`,
    "v=$(omarchy-dock visibility) || exit 0",
    '[ "$v" = off ] && exit 0',
    'mkdir -p "$(dirname "$1")" && printf %s "$v" > "$1" && omarchy-dock visibility off',
  ].join("\n")
  return ["bash", "-c", script, SCRIPT_ARGV0, file]
}

/**
 * Put back the recorded visibility, but only if Glass Dock is no longer
 * enabled (disabled or removed). The plugin also unloads when the shell
 * restarts or quits; it is still enabled then, and the Omarchy dock stays off.
 * The plugin can't ask its own registry here: the shell destroys that before
 * the plugin when it is disabled. Without a record, or if Omarchy can't say,
 * the dock is left as it is.
 */
export function restoreCommand(file, pluginId) {
  const script = [
    "set -o pipefail",
    '[ -f "$1" ] || exit 0',
    `sleep ${SETTLE_SECONDS}`,
    `filter='[.[] | select(.id == $id)][0].enabled // false'`,
    'enabled=$(omarchy plugin list --json | jq -r --arg id "$2" "$filter") || exit 0',
    '[ "$enabled" = true ] && exit 0',
    'v=$(cat "$1")',
    'case "$v" in always|first-app|hidden) omarchy-dock visibility "$v" ;; esac',
    'rm -f "$1"',
  ].join("\n")
  return ["bash", "-c", script, SCRIPT_ARGV0, file, pluginId]
}
