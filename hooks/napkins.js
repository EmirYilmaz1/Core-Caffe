// Napkin notes: what comes to the user's mind while Claude works. It waits next to the
// prompt, and goes to Claude only when the user presses the button, all of it in one message.

const MOST = 20, LONGEST = 2000;

export class Napkins {
  /** `{ id, text, isOut }`, where `isOut` means that it is on its way to Claude. */
  notes = [];
  count = 0;
  /** Is there a field to write on, what is in it so far, and how many there were: a new one is empty. */
  isOpen = false;
  draft = '';
  field = 0;

  get waiting() {
    return this.notes.filter(({ isOut }) => !isOut);
  }

  /** What was kept from before, as texts. */
  recall({ notes = [], draft = '' }) {
    for (const text of notes) this.keep(text);
    this.draft = draft;
  }

  keep(text) {
    const note = text.trim().slice(0, LONGEST);
    if (note) this.notes = [...this.notes, { id: this.count++, text: note }].slice(-MOST);
  }

  /** Enter: the note is written, and the field closes. */
  add(text) {
    this.keep(text);
    this.draft = '';
    this.field += 1;
    this.isOpen = false;
  }

  remove(note) {
    this.notes = this.notes.filter((other) => other !== note);
  }

  /** Takes the notes off the napkin, as one message. `back` puts them there again, and `gone` forgets them. */
  hand() {
    const out = this.waiting;
    for (const note of out) note.isOut = true;
    const texts = out.map(({ text }) => text);
    return {
      text: texts.length === 1 ? texts[0] : texts.map((text, i) => `${i + 1}. ${text.replace(/\n/g, '\n   ')}`).join('\n'),
      back: () => { for (const note of out) note.isOut = false; },
      gone: () => { this.notes = this.notes.filter((note) => !out.includes(note)); },
    };
  }

  /** What to keep for the next time. Notes on their way are not safe yet. */
  get kept() {
    return { notes: this.notes.map(({ text }) => text), draft: this.draft };
  }
}
