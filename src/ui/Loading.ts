/** The screen before the first picture: a line of text and a bar. It is in index.html, so it shows before any script runs. */
export class Loading {
  private readonly root = document.getElementById('loading')!;
  private readonly text = this.root.querySelector('p')!;
  private readonly bar = this.root.querySelector('progress')!;
  private share = 0;

  /** `share` from 0 to 1; the bar never runs back. */
  show(text: string, share: number): void {
    this.share = Math.max(this.share, share); this.bar.value = this.share;
    if (this.text.textContent !== text) this.text.textContent = text;
  }
  /** A thin veil over the picture while the car is taken somewhere else. */
  travel(): void { this.root.hidden = false; this.root.classList.add('travel'); this.share = 0; this.show('Đang dựng phố xá quanh xe…', 0); }
  fail(text: string): void { this.root.hidden = false; this.text.textContent = text; this.bar.hidden = true; }
  done(): void { this.root.hidden = true; }
}
