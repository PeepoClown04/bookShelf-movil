const PREFIX = "[bookshelf]";

export const logger = {
  info(message: string): void {
    process.stdout.write(`${PREFIX} ${message}\n`);
  },
  error(message: string): void {
    process.stderr.write(`${PREFIX} ${message}\n`);
  },
};
