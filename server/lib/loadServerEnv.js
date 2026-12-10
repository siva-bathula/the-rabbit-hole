/**
 * Load server/.env regardless of process cwd (repo root vs server/).
 * Import this module before any code that reads process.env at init time.
 */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const serverDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(serverDir, '.env') });