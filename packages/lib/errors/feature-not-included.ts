import { AppError, AppErrorCode } from './app-error';

/**
 * For features of the Documenso Enterprise Edition, whose code is not part of this edition.
 */
export const featureNotIncludedError = (feature: string) =>
  new AppError(AppErrorCode.NOT_SETUP, {
    message: `${feature} is not included in this edition`,
    statusCode: 501,
  });
