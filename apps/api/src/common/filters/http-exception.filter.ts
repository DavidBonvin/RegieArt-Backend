import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import * as Sentry from '@sentry/node';
import { ErrorResponse } from '@regieart/types';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const { message, details } = this.extractMessage(exception);

    const logMessage = `${request.method} ${request.url} ${status} - ${message}`;

    // Client errors (4xx) are expected traffic: log them as warnings without a stack.
    // Only server errors (5xx) deserve an error log with the stack trace.
    if (status >= 500) {
      this.logger.error(logMessage, exception instanceof Error ? exception.stack : undefined);
      Sentry.captureException(exception);
    } else {
      this.logger.warn(logMessage);
    }

    const errorResponse: ErrorResponse = {
      success: false,
      error: {
        code: status.toString(),
        message,
        ...(details !== undefined && { details }),
      },
    };

    response.status(status).json(errorResponse);
  }

  // ValidationPipe wraps field errors in BadRequestException with a response
  // shaped like `{ message: string[], error, statusCode }`. We surface the
  // array as `details` so clients can render per-field feedback.
  private extractMessage(exception: unknown): { message: string; details?: unknown } {
    if (!(exception instanceof HttpException)) {
      return { message: 'Erreur interne du serveur' };
    }

    const response = exception.getResponse();

    if (typeof response === 'string') {
      return { message: response };
    }

    if (response && typeof response === 'object') {
      const payload = response as { message?: unknown; error?: unknown };

      if (Array.isArray(payload.message)) {
        return {
          message: 'La validation a échoué',
          details: payload.message,
        };
      }

      if (typeof payload.message === 'string') {
        return { message: payload.message };
      }
    }

    return { message: exception.message };
  }
}
