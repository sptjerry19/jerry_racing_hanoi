/** Numbers for the graphics card, collected without a list of boxed values. */
export class Floats {
  size = 0;
  private data = new Float32Array(3072);
  /** Append three numbers. */
  push3(a: number, b: number, c: number): void { this.room(3); this.data[this.size++] = a; this.data[this.size++] = b; this.data[this.size++] = c; }
  push2(a: number, b: number): void { this.room(2); this.data[this.size++] = a; this.data[this.size++] = b; }
  /** A copy of just what was put in. */
  take(): Float32Array<ArrayBuffer> { return this.data.slice(0, this.size); }
  private room(n: number): void {
    if (this.size + n <= this.data.length) return;
    const more = new Float32Array(this.data.length * 2); more.set(this.data); this.data = more;
  }
}
