// Typed HTTP errors. The error middleware maps them to status codes without leaking stacks.

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code: string = 'error',
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Not found') {
    super(404, message, 'not_found');
  }
}

export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, message, 'conflict');
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = 'Missing or invalid Firebase ID token') {
    super(401, message, 'unauthorized');
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = 'Admin role required') {
    super(403, message, 'forbidden');
  }
}
