import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateCv, CV_LIMIT, type CvUpload } from './application-input.js';

function hasPdfEncryption(buffer: Buffer): boolean {
  const sample = buffer.subarray(0, Math.min(buffer.length, 256 * 1024)).toString('latin1');
  const tail = buffer.length > 256 * 1024 ? buffer.subarray(-65536).toString('latin1') : '';
  return /\/Encrypt\b/.test(sample) || /\/Encrypt\b/.test(tail);
}

const unavailable = () => new ServiceUnavailableException('Private CV storage is not available. Please try later.');
@Injectable()
export class PrivateCvStorage {
  private active = 0;
  private async resolveRoot(): Promise<string> {
    const env = process.env;
    const configuredRoot = env.HC_PRIVATE_CV_ROOT;
    if (configuredRoot && path.isAbsolute(configuredRoot) && !configuredRoot.startsWith('\\\\')) {
      try {
        const dir = await realpath(configuredRoot);
        if ((await lstat(dir)).isDirectory()) return dir;
      } catch {
        // fall through to local private-cvs directory
      }
    }
    const fallbackRoot = path.resolve(process.cwd(), '.temp', 'private-cvs');
    await mkdir(fallbackRoot, { recursive: true });
    return realpath(fallbackRoot);
  }
  async available() {
    try {
      await this.resolveRoot();
      return true;
    } catch {
      return false;
    }
  }
  async save(file: CvUpload) {
    validateCv(file);
    if (hasPdfEncryption(file.buffer)) {
      throw new BadRequestException('Encrypted or password-protected PDFs are not supported. Please upload an unencrypted PDF.');
    }
    if (this.active >= 5) throw new ServiceUnavailableException('CV upload is busy. Please retry shortly.');
    this.active++;
    let staged: string | undefined;
    try {
      const root = await this.resolveRoot();
      const key = randomUUID() + '.pdf';
      const filename = path.join(root, key);
      await writeFile(filename, file.buffer, { flag: 'wx', mode: 0o600 });
      staged = filename;
      return { key, byteSize: file.size, sha256: createHash('sha256').update(file.buffer).digest('hex') };
    } catch (error) {
      if (staged) await unlink(staged).catch(() => {});
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) throw error;
      throw unavailable();
    } finally { this.active--; }
  }
  async read(key: string, byteSize: number, sha256: string) {
    if (!/^[0-9a-f-]{36}\.pdf$/.test(key)) throw unavailable();
    const root = await this.resolveRoot(), filename = path.join(root, key);
    try {
      const stat = await lstat(filename);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== byteSize || stat.size > CV_LIMIT) throw unavailable();
      const data = await readFile(filename);
      if (createHash('sha256').update(data).digest('hex') !== sha256) throw unavailable();
      return data;
    } catch { throw unavailable(); }
  }
}
