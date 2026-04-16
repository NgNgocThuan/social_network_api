/*import { sql } from '../../db.js';

export async function selectUserByUsernameOrEmail(username) {
    const { rows } =
        await sql`SELECT * FROM users WHERE username = ${username} OR email = ${username}`;
    return rows[0] || null;
}

export async function selectUserById(userId) {
    const { rows } = await sql`SELECT * FROM users WHERE id = ${userId}`;
    return rows[0] || null;
}

export async function insertUser({
    username,
    email,
    hashedPassword,
    dateOfBirth
}) {
    const { rows } = await sql`
      INSERT INTO users (username, email, hashed_password, date_of_birth)
      VALUES (${username}, ${email}, ${hashedPassword}, ${dateOfBirth || null})
      RETURNING id, username, email, date_of_birth, is_admin, created_at`;
    return rows[0] || null;
}

export async function insertRefreshToken({ userId, tokenHash, expiresAt }) {
    await sql`INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (${userId}, ${tokenHash}, ${expiresAt})`;
}*/
import bcrypt from 'bcryptjs';
import { sql } from '../../db.js';

export async function selectUserByUsernameOrEmail(usernameOrEmail) {
    const { rows } = await sql`
      SELECT * FROM users
      WHERE username = ${usernameOrEmail} OR email = ${usernameOrEmail}`;
    return rows[0] || null;
}

export async function selectUserById(userId) {
    const { rows } = await sql`
      SELECT * FROM users
      WHERE id = ${userId}`;
    return rows[0] || null;
}

export async function insertUser({
    username,
    email,
    hashedPassword,
    dateOfBirth
}) {
    const { rows } = await sql`
      INSERT INTO users (username, email, hashed_password, date_of_birth)
      VALUES (${username}, ${email}, ${hashedPassword}, ${dateOfBirth || null})
      RETURNING id, username, email, avatar_url, date_of_birth, is_admin, created_at`;
    return rows[0] || null;
}

export async function insertRefreshToken({ userId, tokenHash, expiresAt }) {
    const { rows } = await sql`
      INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
      VALUES (${userId}, ${tokenHash}, ${expiresAt})
      RETURNING id, user_id, token_hash, expires_at, created_at`;
    return rows[0] || null;
}

export async function selectValidRefreshTokensByUserId(userId) {
    const { rows } = await sql`
      SELECT *
      FROM refresh_tokens
      WHERE user_id = ${userId}
        AND expires_at > NOW()
      ORDER BY created_at DESC`;
    return rows;
}

export async function findMatchingRefreshToken(userId, refreshToken) {
    const tokens = await selectValidRefreshTokensByUserId(userId);

    for (const tokenRow of tokens) {
        const matched = await bcrypt.compare(refreshToken, tokenRow.token_hash);
        if (matched) return tokenRow;
    }

    return null;
}

export async function deleteRefreshTokenById(tokenId) {
    await sql`
      DELETE FROM refresh_tokens
      WHERE id = ${tokenId}`;
}

export async function deleteAllRefreshTokensByUserId(userId) {
    await sql`
      DELETE FROM refresh_tokens
      WHERE user_id = ${userId}`;
}

export async function deleteExpiredRefreshTokens() {
    await sql`
      DELETE FROM refresh_tokens
      WHERE expires_at <= NOW()`;
}
