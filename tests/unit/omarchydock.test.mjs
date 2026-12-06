import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import * as O from "../../core/lib/omarchydock.mjs"

const ID = "jesperfiltenborg.glassdock"

// A fake `omarchy-dock` that keeps its visibility in a file, and a fake
// `omarchy plugin list --json` that reports Glass Dock enabled or not, so the
// commands run for real against them.
function sandbox(visibility, enabled = true) {
  const dir = mkdtempSync(join(tmpdir(), "glassdock-od-"))
  const store = join(dir, "visibility")
  writeFileSync(store, visibility)
  const bin = join(dir, "omarchy-dock")
  const script = [
    "#!/bin/bash",
    '[ "$1" = visibility ] || exit 1',
    `if [ $# -eq 1 ]; then cat "${store}"; else printf %s "$2" > "${store}"; fi`,
  ]
  writeFileSync(bin, `${script.join("\n")}\n`)
  chmodSync(bin, 0o755)
  const plugins = JSON.stringify(enabled === null ? [] : [{ id: ID, enabled }])
  writeFileSync(join(dir, "omarchy"), `#!/bin/bash\necho '${plugins}'\n`)
  chmodSync(join(dir, "omarchy"), 0o755)
  const run = argv =>
    execFileSync(argv[0], argv.slice(1), { env: { ...process.env, PATH: `${dir}:${process.env.PATH}` } })
  return {
    file: join(dir, "state", "omarchy-dock-visibility"),
    run,
    visibility: () => readFileSync(store, "utf8"),
  }
}

describe("state file", () => {
  it("prefers XDG_STATE_HOME and falls back to ~/.local/state", () => {
    assert.equal(O.stateFile({ HOME: "/h", XDG_STATE_HOME: "/s" }), "/s/glassdock/omarchy-dock-visibility")
    assert.equal(
      O.stateFile({ HOME: "/h", XDG_STATE_HOME: "" }),
      "/h/.local/state/glassdock/omarchy-dock-visibility",
    )
  })
})

describe("hiding and restoring the Omarchy dock", () => {
  it("turns the dock off and records its old visibility", () => {
    const s = sandbox("hidden")
    s.run(O.hideCommand(s.file))
    assert.equal(s.visibility(), "off")
    assert.equal(readFileSync(s.file, "utf8"), "hidden")
  })

  it("keeps the first record across restarts", () => {
    const s = sandbox("always")
    s.run(O.hideCommand(s.file))
    s.run(O.restoreCommand(s.file, ID))
    s.run(O.hideCommand(s.file))
    assert.equal(s.visibility(), "off")
    assert.equal(readFileSync(s.file, "utf8"), "always")
  })

  for (const [why, enabled] of [
    ["disabled", false],
    ["removed", null],
  ]) {
    it(`gives back the old visibility once Glass Dock is ${why}`, () => {
      const s = sandbox("hidden", enabled)
      s.run(O.hideCommand(s.file))
      s.run(O.restoreCommand(s.file, ID))
      assert.equal(s.visibility(), "hidden")
      assert.equal(existsSync(s.file), false)
    })
  }

  it("leaves a dock the user had turned off alone", () => {
    const s = sandbox("off", false)
    s.run(O.hideCommand(s.file))
    assert.equal(existsSync(s.file), false)
    s.run(O.restoreCommand(s.file, ID))
    assert.equal(s.visibility(), "off")
  })

  it("passes paths and ids as arguments, not as script text", () => {
    const argv = O.restoreCommand("/tmp/a b/$(x)", "$(y)")
    assert.deepEqual(argv.slice(-2), ["/tmp/a b/$(x)", "$(y)"])
    assert.equal(argv[2].includes("$(x)") || argv[2].includes("$(y)"), false)
    assert.equal(O.hideCommand("/tmp/$(x)")[2].includes("$(x)"), false)
  })
})
