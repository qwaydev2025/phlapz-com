const fs = require('fs');
const path = require('path');

const retentionMs = 90 * 24 * 60 * 60 * 1000;

class CareerStore {
  constructor(dataPath) {
    this.directory = path.join(dataPath, 'private-career-applications');
    fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 });
  }

  async create(context, application) {
    if (context) {
      await context.client.query(
        `INSERT INTO phlapz_career_applications (id, name, email, phone, interest, resume, cover_letter, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [application.id, application.name, application.email, application.phone, application.interest,
          application.resume, application.coverLetter, application.createdAt]
      );
      return;
    }
    const record = {
      ...application,
      resume: application.resume.toString('base64'),
      coverLetter: application.coverLetter.toString('base64')
    };
    const temporary = path.join(this.directory, `${application.id}.tmp`);
    try {
      fs.writeFileSync(temporary, JSON.stringify(record), { flag: 'wx', mode: 0o600 });
      fs.renameSync(temporary, path.join(this.directory, `${application.id}.json`));
    } catch (error) {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
      throw error;
    }
  }

  async list(context) {
    if (context) {
      const result = await context.client.query(
        `SELECT id, name, email, phone, interest, created_at AS "createdAt"
         FROM phlapz_career_applications WHERE created_at > now() - interval '90 days'
         ORDER BY created_at DESC`
      );
      return result.rows;
    }
    return this.readLocal().filter((entry) => Date.parse(entry.createdAt) > Date.now() - retentionMs)
      .map(({ resume, coverLetter, ...entry }) => entry)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async document(context, id, type) {
    if (context) {
      const column = type === 'resume' ? 'resume' : 'cover_letter';
      const result = await context.client.query(
        `SELECT ${column} AS document FROM phlapz_career_applications
         WHERE id = $1 AND created_at > now() - interval '90 days'`, [id]
      );
      return result.rows[0]?.document || null;
    }
    const entry = this.readLocal().find((item) => item.id === id && Date.parse(item.createdAt) > Date.now() - retentionMs);
    return entry ? Buffer.from(type === 'resume' ? entry.resume : entry.coverLetter, 'base64') : null;
  }

  async purge(context) {
    if (context) {
      await context.client.query("DELETE FROM phlapz_career_applications WHERE created_at <= now() - interval '90 days'");
      return;
    }
    for (const entry of this.readLocal()) {
      if (Date.parse(entry.createdAt) <= Date.now() - retentionMs) {
        fs.unlinkSync(path.join(this.directory, `${entry.id}.json`));
      }
    }
  }

  readLocal() {
    return fs.readdirSync(this.directory)
      .filter((name) => /^[0-9a-f-]{36}\.json$/.test(name))
      .map((name) => JSON.parse(fs.readFileSync(path.join(this.directory, name), 'utf8')));
  }
}

module.exports = { CareerStore };
