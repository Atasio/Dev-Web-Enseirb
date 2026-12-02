import pino from "pino";

const destination = process.env.NODE_ENV === "production"
  ? undefined
  : pino.transport({
      target: "pino-pretty",
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    });

const options = {
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: [
      "password",
      "passwordHash",
      "jwt",
      "accessToken",
      "refreshToken",
      "apiKey",
      "authorization",
      "headers.authorization",
      "req.headers.authorization",
    ],
    censor: "[REDACTED]",
  },
};

export const logger = destination
  ? pino(options, destination)
  : pino(options);
