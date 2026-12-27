// What the café keeps in $.state: three numbers that change when something has to be drawn again.

declare module 'claude-code' {
  interface PluginState {
    'core-caffe': {
      /** For the café itself: behind the conversation, and in its panel. */
      scene: number
      /** For the rows that the café adds to the conversation. */
      rows: number
      /** For the panel while the user scrolls in it. Then nothing else draws it again. */
      pane: number
    }
  }
}
