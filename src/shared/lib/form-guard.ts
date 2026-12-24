/** Knows whether a form differs from when it opened, or was last saved. */
export class FormGuard {
  private form: HTMLFormElement | null = null
  private saved = ""

  attach(form: HTMLFormElement | null) {
    this.form = form
    this.markSaved()
  }

  isDirty() {
    return this.read() !== this.saved
  }

  markSaved() {
    this.saved = this.read()
  }

  private read() {
    return this.form
      ? JSON.stringify([...new FormData(this.form).entries()])
      : ""
  }
}
