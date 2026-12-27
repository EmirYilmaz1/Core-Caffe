// Loads the mod into Claude Code's own test kit. Run with: claude plugin test
import { expect, mock, test } from 'claude-code/testing'

/** In place of every drawing of the room. */
const ROOM = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3040 2400"><path d="M0 0h9v9z"/></svg>'

const PANE = {
  plugin: 'core-caffe',
  component: 'Pane',
  requestId: 'core-caffe',
  viewport: { columns: 160, rows: 50 },
  props: {
    title: 'Core Caffe',
    isFocused: false,
    bodyColumns: 70,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

test('the desktop app accepts the drawing, and a message goes to Claude', async ($, on) => {
  const sent: string[] = []
  mock.clock(on)
  on('fs.read', () => ({ value: ROOM }))
  on('prompt.submit', ($, e) => {
    sent.push(e.text)
    return { text: e.text }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /could not be drawn|çizilemedi/ })).toBeUndefined()
  await ui.input({ key: 'message', text: 'Merhaba' })
  expect(sent).toEqual(['Merhaba'])
  await ui.unmount()
})

for (const surface of ['desktop', 'terminal'] as const) {
  for (const [choice, other, first] of [['colours', 'ocean', 'terracotta'], ['outfit', 'winter', 'classic'], ['pet', 'dog', 'cat'], ['fur', 'black', 'ginger']]) {
    test(`the user can choose the ${choice} in the panel: ${surface}`, { timeoutMs: 20000 }, async ($, on) => {
      const kept: Record<string, any> = {}
      mock.clock(on)
      on('store.get', () => ({ value: null }))
      on('store.set', ($, e) => {
        kept[e.key] = e.value
        return { value: undefined }
      })
      on('fs.read', () => ({ value: surface === 'desktop' ? ROOM : { base64: 'gICA'.repeat(412 * 240) } }))
      const ui = await $.ui.mount({ ...PANE, surface })
      await ui.press({ key: 'design' })
      const page = { colours: 'colours', outfit: 'people', pet: 'pets', fur: 'pets' }[choice]
      await ui.press({ key: `page-${page}` })
      await ui.press({ key: `${choice}-${other}` })
      expect(kept.design).toEqual({ colours: 'terracotta', wear: 'cap', hair: 'chestnut', shirt: 'cream', skin: 'peach', outfit: 'classic', pet: 'cat', fur: choice === 'pet' ? 'cream' : 'ginger', mode: 'auto', cinema: 'on', view: 'whole', special: 'on', [choice]: other })
      expect(await ui.find({ type: 'Text', text: /could not be drawn|çizilemedi/ })).toBeUndefined()
      await ui.press({ key: `${choice}-${first}` })
      await ui.unmount()
    })
  }
}

test('a terminal gets the café in blocks, and words', async ($, on) => {
  mock.clock(on)
  on('store.get', () => ({ value: null }))
  on('fs.read', () => ({ value: { base64: 'gICA'.repeat(412 * 240) } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Raster' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /could not be drawn|çizilemedi/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /Drinks coffee|Kahvesini içiyor/ })).toBeDefined()
  await ui.unmount()
})

test('in a terminal the café opens, and the quiet table has a way back', async ($, on) => {
  const opened: any[] = []
  mock.clock(on)
  on('store.get', ($, e) => ({ value: e.key === 'isWelcomed' ? true : null }))
  on('store.set', () => ({ value: undefined }))
  on('fs.read', () => ({ value: { base64: 'gICA'.repeat(412 * 240) } }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('ui.panes', () => ({ value: opened }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.open', ($, e) => {
    opened.push({ id: e.id })
    return { value: { isOpen: true } }
  })
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'a terminal' } }))
  await $.command.run({ command: 'cafe', args: '' })
  expect(opened.length).toBe(1)
  await $.command.run({ command: 'cafe', args: 'quiet' })
  const ui = await $.ui.mount({
    plugin: 'core-caffe', component: 'AbovePrompt', surface: 'terminal', requestId: 'row', viewport: { columns: 160, rows: 50 },
    props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 80, scroll: { offset: 0, bodyRows: 20 }, view: {} },
  } as any)
  expect(await ui.find({ key: 'quiet' })).toBeDefined()
  await ui.press({ key: 'quiet' })
  await ui.unmount()
})

for (const viewport of [{ columns: 160, rows: 50 }, { columns: 240, rows: 60 }, { columns: 80, rows: 50 }]) {
  test(`the desktop app accepts the café behind the conversation at ${viewport.columns}x${viewport.rows}`, async ($, on) => {
    mock.clock(on)
    on('store.get', () => ({ value: null }))
    on('fs.read', () => ({ value: ROOM }))
    const ui = await $.ui.mount({
      plugin: 'core-caffe', component: 'Backdrop', requestId: 'cafe', surface: 'desktop', viewport,
      props: { plugin: 'core-caffe', scene: 'cafe', glass: { blur: 0, opacity: 0.16 } },
    })
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    await ui.unmount()
  })
}

test('the desktop app accepts the whole theme, with sounds and message styles', async ($, on) => {
  const themes: any[] = []
  mock.clock(on)
  on('store.get', () => ({ value: null }))
  on('store.set', () => ({ value: undefined }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.toast', () => ({ value: undefined }))
  on('theme.set', ($, e) => {
    themes.push(e)
    return { value: { isDrawn: true, requestId: 'cafe' } }
  })
  await $.command.run({ command: 'cafe', args: '' })
  // A refused theme is tried again with less in it, so there has to be exactly one.
  expect(themes.length).toBe(1)
  expect(themes[0].sound).toBeDefined()
  expect(themes[0].style).toBeDefined()
})

test('the desktop app accepts what the café adds to each row of the conversation', async ($, on) => {
  mock.clock(on)
  on('store.get', ($, e) => ({ value: e.key === 'isWelcomed' ? true : null }))
  on('store.set', () => ({ value: undefined }))
  on('fs.read', () => ({ value: ROOM }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.toast', () => ({ value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'cafe' } }))
  on('agent.spawn', ($, e) => ({ model: 'opus', agentId: e.description }))
  await $.command.run({ command: 'cafe', args: '' })
  for (const name of ['Tests', 'Prices']) await $.agent.spawn({ description: name, prompt: name, subagentType: 'general-purpose' })

  const site = { plugin: 'core-caffe', surface: 'desktop', requestId: 'row', viewport: { columns: 107, rows: 35 } }
  const prompt = { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 104, scroll: { offset: 0, bodyRows: 20 }, view: {} }
  // Where the app refuses a tree it draws its own row, and nothing of the café is there.
  for (const [component, names, props] of [
    ['AssistantMessage', [], { text: 'Hello', isFirstOfReply: true }],
    ['Spinner', [], { word: 'Working', message: null, suffix: '…', mode: 'thinking' }],
    ['UserMessage', ['Tests'], { text: 'Done', origin: { kind: 'task-notification' }, isExpanded: false, task: { id: 'Tests', status: 'completed', durationMs: 5000 } }],
    ['AbovePrompt', ['Tests', 'Prices'], prompt],
  ] as const) {
    const ui = await $.ui.mount({ ...site, component, props } as any)
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    for (const name of names) expect(await ui.find({ type: 'Text', text: new RegExp(name) })).toBeDefined()
    await ui.unmount()
  }
  const ui = await $.ui.mount({ ...site, component: 'CommandOutput', props: { command: 'other', args: '', text: 'Hello', isErrored: false } } as any)
  expect(await ui.find({ type: 'Box' })).toBeDefined()
  await ui.unmount()
})

test('a step of a helper shows in the row above the prompt as soon as it begins', async ($, on) => {
  mock.clock(on)
  on('store.get', ($, e) => ({ value: e.key === 'isWelcomed' ? true : null }))
  on('store.set', () => ({ value: undefined }))
  on('fs.read', () => ({ value: ROOM }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.toast', () => ({ value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'cafe' } }))
  on('agent.spawn', ($, e) => ({ model: 'opus', agentId: e.description }))
  on('tool.call', () => ({ result: 'ok' }))
  await $.command.run({ command: 'cafe', args: '' })
  for (const name of ['Tests', 'Prices']) await $.agent.spawn({ description: name, prompt: name, subagentType: 'general-purpose' })
  const ui = await $.ui.mount({
    plugin: 'core-caffe', component: 'AbovePrompt', surface: 'desktop', requestId: 'row', viewport: { columns: 107, rows: 35 },
    props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 20, bodyColumns: 104, scroll: { offset: 0, bodyRows: 20 }, view: {} },
  } as any)
  expect(await ui.find({ type: 'Text', text: /prices\.ts/ })).toBeUndefined()
  // Nothing but the number in $.state asks for this drawing.
  await $.tool.call({ tool: 'Read', file_path: 'prices.ts', agentId: 'Prices' } as any)
  expect(await ui.find({ type: 'Text', text: /prices\.ts/ })).toBeDefined()
  await ui.unmount()
})
