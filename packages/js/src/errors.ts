export class Gid128Error extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Gid128Error";
  }
}
