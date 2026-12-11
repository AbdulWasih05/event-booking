import { Prisma, type PrismaClient, type User } from '@prisma/client';
import bcrypt from 'bcrypt';
import { ConflictError, UnauthorizedError } from '../errors';
import type { Clock } from '../shared/clock';
import type { LoginInput, RegisterInput, Role } from './schemas';
import { signToken } from './tokens';

const BCRYPT_COST = 10;
const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';
// Compared against when the email is unknown. Hashed once at load, at the real cost, so the
// comparison takes as long as one against a stored hash. The value hashed is never a usable password:
// the user is still null, so login fails whatever the comparison returns.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', BCRYPT_COST);

export interface AuthDeps {
  prisma: PrismaClient;
  clock: Clock;
  jwtSecret: string;
}

/** The user as the API shows it: everything except the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export type AuthService = ReturnType<typeof createAuthService>;

function toPublicUser({ id, name, email, role, createdAt }: User): PublicUser {
  // role is a plain String column (no enums on SQLite); only this service and the seed write it.
  return { id, name, email, role: role as Role, createdAt };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === UNIQUE_CONSTRAINT_VIOLATION
  );
}

export function createAuthService({ prisma, clock, jwtSecret }: AuthDeps) {
  function toAuthResult(user: User): AuthResult {
    const publicUser = toPublicUser(user);
    const token = signToken({ userId: user.id, role: publicUser.role }, { jwtSecret, clock });
    return { user: publicUser, token };
  }

  /**
   * Creates a USER (never an ADMIN) and signs them in.
   * Throws ConflictError EMAIL_TAKEN if the email is already registered.
   */
  async function register({ name, email, password }: RegisterInput): Promise<AuthResult> {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    try {
      const user = await prisma.user.create({
        data: { name, email, passwordHash, role: 'USER', createdAt: clock.now() },
      });
      return toAuthResult(user);
    } catch (error) {
      // Rely on the unique index instead of checking first: two simultaneous sign-ups cannot both win.
      if (isUniqueViolation(error)) {
        throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
      }
      throw error;
    }
  }

  /**
   * Signs a user in. An unknown email and a wrong password throw the same
   * UnauthorizedError INVALID_CREDENTIALS, and both run one bcrypt comparison (an unknown email is
   * compared against a dummy hash), so neither the response nor its timing reveals which emails exist.
   */
  async function login({ email, password }: LoginInput): Promise<AuthResult> {
    const user = await prisma.user.findUnique({ where: { email } });
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !passwordMatches) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }
    return toAuthResult(user);
  }

  return { register, login };
}
