export class ErrorValuacion extends Error {
  constructor(
    message: string,
    public readonly codigo: number = 500,
  ) {
    super(message);
    this.name = "ErrorValuacion";
  }
}
