import QtQuick
import Quickshell
import "lib/omarchydock.mjs" as Logic

// Keeps Omarchy's own dock off while Glass Dock is enabled, and gives it back
// its old visibility when Glass Dock is disabled or removed. The rules are in
// core/lib/omarchydock.mjs.
Item {
  id: root

  required property string pluginId

  readonly property string stateFile: Logic.stateFile({
    HOME: Quickshell.env("HOME"),
    XDG_STATE_HOME: Quickshell.env("XDG_STATE_HOME")
  })

  Component.onCompleted: Quickshell.execDetached(Logic.hideCommand(stateFile))

  Component.onDestruction: Quickshell.execDetached(Logic.restoreCommand(stateFile, pluginId))
}
