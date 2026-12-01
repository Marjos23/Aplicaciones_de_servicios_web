import {
  registerDecorator,
  ValidationOptions,
} from 'class-validator';

export function MaxUtf8ByteLength(
  maxBytes: number,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target, propertyKey) => {
    registerDecorator({
      name: 'maxUtf8ByteLength',
      target: target.constructor,
      propertyName: propertyKey.toString(),
      constraints: [maxBytes],
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return (
            typeof value === 'string' &&
            Buffer.byteLength(value, 'utf8') <= maxBytes
          );
        },
        defaultMessage(): string {
          return `${propertyKey.toString()} must not exceed ${maxBytes} UTF-8 bytes`;
        },
      },
    });
  };
}
