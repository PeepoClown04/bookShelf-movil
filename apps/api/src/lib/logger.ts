const PREFIX = "[bookshelf]";

export const logger = {
  info(message: string): void {
    process.stdout.write(`${PREFIX} ${message}\n`);
  },
  warn(message: string): void {
    process.stderr.write(`${PREFIX} WARN ${message}\n`);
  },
  error(message: string): void {
    process.stderr.write(`${PREFIX} ${message}\n`);
  },
};
