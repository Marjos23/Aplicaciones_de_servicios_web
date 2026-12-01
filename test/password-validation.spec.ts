import { validateSync } from 'class-validator';
import { LoginDto } from '../src/auth/dto/login.dto';
import { RegisterDto } from '../src/auth/dto/register.dto';

describe('password DTO validation', () => {
  it('rejects passwords that exceed bcrypt UTF-8 byte limit', () => {
    const registration = Object.assign(new RegisterDto(), {
      email: 'user@example.com',
      password: 'á'.repeat(37),
    });
    const login = Object.assign(new LoginDto(), {
      email: 'user@example.com',
      password: 'á'.repeat(37),
    });

    expect(validateSync(registration).map((error) => error.property)).toContain(
      'password',
    );
    expect(validateSync(login).map((error) => error.property)).toContain(
      'password',
    );
  });

  it('accepts a password at the bcrypt byte limit', () => {
    const registration = Object.assign(new RegisterDto(), {
      email: 'user@example.com',
      password: 'á'.repeat(36),
    });

    expect(validateSync(registration)).toHaveLength(0);
  });
});
