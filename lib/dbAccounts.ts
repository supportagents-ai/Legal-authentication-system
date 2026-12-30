import { getDb, logAuditEvent } from "./db";
import type { CallLog, LegalAccount, SignatoryMember, StatusPhase, UploadedDocument } from "./mockData";

interface LegalAccountRow {
  id: string;
  date: string;
  expert: string;
  last_status: string;
  last_updated_by: string;
  last_updated_at: string;
  phase: StatusPhase;
  profile_url: string;
  admin_name: string;
  company_name: string;
  signers: string;
  signers_rules: string;
  rejection_reason: string;
  rejection_updated_at: string;
  prowal: string;
  expert_signature_email_sent_date: string;
  user_signed_email_received_date: string;
  wallex_signed_contract_sent_date: string;
  national_id: string;
  registration_number: string;
  registration_date: string;
  company_type: string;
  postal_code: string;
  company_phone: string;
  company_address: string;
  iban: string;
  account_number: string;
  bank_name: string;
  economic_code: string;
  newspaper_number: string;
  gazette_verified: number;
  subscription_type: "vip" | "standard";
  form_completion_percentage: number;
}

interface CallLogRow {
  account_id: string;
  call_date: string;
  expert: string;
  status: string;
  result: string;
  recall_interval: string;
}

interface SignatoryRow {
  account_id: string;
  member_id: string;
  full_name: string;
  national_id: string;
  role: string;
}

interface DocumentRow {
  account_id: string;
  doc_kind: "changes_gazette" | "intro_letter";
  name: string;
  size: string;
  mime_type: string;
  data_url: string | null;
  upload_date: string;
}

function safeStr(val: unknown, maxLen = 2000): string {
  if (typeof val !== "string") return "";
  return val.length > maxLen ? val.slice(0, maxLen) : val;
}

function safePhase(val: unknown): StatusPhase {
  return val === "approved" || val === "processing" ? val : "initial";
}

function safeSubType(val: unknown): "vip" | "standard" {
  return val === "vip" ? "vip" : "standard";
}

function safeUrl(val: unknown): string {
  const s = safeStr(val, 1000).trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return "";
}

function safeDataUrl(val: unknown): string | null {
  if (typeof val !== "string" || !val) return null;
  // Cap uploaded file dataUrl size (~7MB) and restrict to safe document/image MIME types
  if (val.length > 7 * 1024 * 1024) return null;
  if (/^data:(application\/pdf|image\/(png|jpeg|jpg|webp|gif));base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val;
  }
  return null;
}

function sanitizeAccount(input: unknown): LegalAccount | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const id = safeStr(raw.id, 128).trim();
  if (!id) return null;

  const callLogs: CallLog[] = Array.isArray(raw.callLogs)
    ? raw.callLogs.slice(0, 500).map((item) => {
        const l = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          date: safeStr(l.date, 40),
          expert: safeStr(l.expert, 120),
          status: safeStr(l.status, 200),
          result: safeStr(l.result, 1000),
          recallInterval: safeStr(l.recallInterval, 200),
        };
      })
    : [];

  const signatories: SignatoryMember[] = Array.isArray(raw.signatories)
    ? raw.signatories.slice(0, 100).map((item, idx) => {
        const s = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          id: safeStr(s.id, 80) || `${id}_sig_${idx + 1}`,
          fullName: safeStr(s.fullName, 200),
          nationalId: safeStr(s.nationalId, 20),
          role: safeStr(s.role, 120),
        };
      })
    : [];

  const sanitizeDoc = (d: unknown): UploadedDocument | null => {
    if (!d || typeof d !== "object") return null;
    const obj = d as Record<string, unknown>;
    const name = safeStr(obj.name, 255);
    if (!name) return null;
    return {
      name,
      size: safeStr(obj.size, 64),
      type: safeStr(obj.type, 100),
      dataUrl: safeDataUrl(obj.dataUrl) ?? undefined,
      uploadDate: safeStr(obj.uploadDate, 40),
    };
  };

  return {
    id,
    date: safeStr(raw.date, 40),
    expert: safeStr(raw.expert, 120),
    lastStatus: safeStr(raw.lastStatus, 300),
    lastUpdatedBy: safeStr(raw.lastUpdatedBy, 120),
    lastUpdatedAt: safeStr(raw.lastUpdatedAt, 60),
    phase: safePhase(raw.phase),
    profileUrl: safeUrl(raw.profileUrl),
    adminName: safeStr(raw.adminName, 200),
    companyName: safeStr(raw.companyName, 300),
    signers: safeStr(raw.signers, 1000),
    signatories,
    signersRules: safeStr(raw.signersRules, 1000),
    rejectionReason: safeStr(raw.rejectionReason, 4000),
    rejectionUpdatedAt: safeStr(raw.rejectionUpdatedAt, 60),
    prowal: safeStr(raw.prowal, 120),
    expertSignatureEmailSentDate: safeStr(raw.expertSignatureEmailSentDate, 40),
    userSignedEmailReceivedDate: safeStr(raw.userSignedEmailReceivedDate, 40),
    wallexSignedContractSentDate: safeStr(raw.wallexSignedContractSentDate, 40),
    callLogs,
    nationalId: safeStr(raw.nationalId, 30),
    registrationNumber: safeStr(raw.registrationNumber, 40),
    registrationDate: safeStr(raw.registrationDate, 40),
    companyType: safeStr(raw.companyType, 120),
    postalCode: safeStr(raw.postalCode, 30),
    companyPhone: safeStr(raw.companyPhone, 40),
    companyAddress: safeStr(raw.companyAddress, 1000),
    iban: safeStr(raw.iban, 50),
    accountNumber: safeStr(raw.accountNumber, 50),
    bankName: safeStr(raw.bankName, 120),
    economicCode: safeStr(raw.economicCode, 40),
    newspaperNumber: safeStr(raw.newspaperNumber, 120),
    gazetteVerified: Boolean(raw.gazetteVerified),
    subscriptionType: safeSubType(raw.subscriptionType),
    formCompletionPercentage:
      typeof raw.formCompletionPercentage === "number" && Number.isFinite(raw.formCompletionPercentage)
        ? Math.min(100, Math.max(0, Math.round(raw.formCompletionPercentage)))
        : 0,
    changesGazetteFile: sanitizeDoc(raw.changesGazetteFile),
    introLetterFile: sanitizeDoc(raw.introLetterFile),
  };
}

export function getAllLegalAccounts(options?: { includeDocumentData?: boolean }): LegalAccount[] {
  const includeDocData = options?.includeDocumentData !== false;
  const db = getDb();

  const accountRows = db
    .prepare("SELECT * FROM legal_accounts ORDER BY date DESC, rowid ASC")
    .all() as unknown as LegalAccountRow[];

  const callRows = db
    .prepare("SELECT account_id, call_date, expert, status, result, recall_interval FROM call_logs ORDER BY id ASC")
    .all() as unknown as CallLogRow[];

  const sigRows = db
    .prepare("SELECT account_id, member_id, full_name, national_id, role FROM account_signatories ORDER BY id ASC")
    .all() as unknown as SignatoryRow[];

  const docRows = db
    .prepare(
      includeDocData
        ? "SELECT account_id, doc_kind, name, size, mime_type, data_url, upload_date FROM account_documents"
        : "SELECT account_id, doc_kind, name, size, mime_type, NULL as data_url, upload_date FROM account_documents"
    )
    .all() as unknown as DocumentRow[];

  const callsByAccount = new Map<string, CallLog[]>();
  for (const r of callRows) {
    const list = callsByAccount.get(r.account_id) || [];
    list.push({
      date: r.call_date,
      expert: r.expert,
      status: r.status,
      result: r.result,
      recallInterval: r.recall_interval,
    });
    callsByAccount.set(r.account_id, list);
  }

  const sigsByAccount = new Map<string, SignatoryMember[]>();
  for (const r of sigRows) {
    const list = sigsByAccount.get(r.account_id) || [];
    list.push({
      id: r.member_id,
      fullName: r.full_name,
      nationalId: r.national_id,
      role: r.role,
    });
    sigsByAccount.set(r.account_id, list);
  }

  const docsByAccount = new Map<
    string,
    { changesGazetteFile?: UploadedDocument; introLetterFile?: UploadedDocument }
  >();
  for (const r of docRows) {
    const entry = docsByAccount.get(r.account_id) || {};
    const doc: UploadedDocument = {
      name: r.name,
      size: r.size,
      type: r.mime_type,
      uploadDate: r.upload_date,
      ...(includeDocData && r.data_url ? { dataUrl: r.data_url } : {}),
    };
    if (r.doc_kind === "changes_gazette") entry.changesGazetteFile = doc;
    else if (r.doc_kind === "intro_letter") entry.introLetterFile = doc;
    docsByAccount.set(r.account_id, entry);
  }

  return accountRows.map((row) => {
    const docs = docsByAccount.get(row.id);
    const sigs = sigsByAccount.get(row.id);
    return {
      id: row.id,
      date: row.date,
      expert: row.expert,
      lastStatus: row.last_status,
      lastUpdatedBy: row.last_updated_by || undefined,
      lastUpdatedAt: row.last_updated_at || undefined,
      phase: row.phase,
      profileUrl: row.profile_url,
      adminName: row.admin_name,
      companyName: row.company_name,
      signers: row.signers,
      signatories: sigs && sigs.length > 0 ? sigs : undefined,
      signersRules: row.signers_rules || undefined,
      rejectionReason: row.rejection_reason,
      rejectionUpdatedAt: row.rejection_updated_at || undefined,
      prowal: row.prowal,
      expertSignatureEmailSentDate: row.expert_signature_email_sent_date,
      userSignedEmailReceivedDate: row.user_signed_email_received_date,
      wallexSignedContractSentDate: row.wallex_signed_contract_sent_date,
      callLogs: callsByAccount.get(row.id) || [],
      nationalId: row.national_id || undefined,
      registrationNumber: row.registration_number || undefined,
      registrationDate: row.registration_date || undefined,
      companyType: row.company_type || undefined,
      postalCode: row.postal_code || undefined,
      companyPhone: row.company_phone || undefined,
      companyAddress: row.company_address || undefined,
      iban: row.iban || undefined,
      accountNumber: row.account_number || undefined,
      bankName: row.bank_name || undefined,
      economicCode: row.economic_code || undefined,
      newspaperNumber: row.newspaper_number || undefined,
      gazetteVerified: Boolean(row.gazette_verified),
      subscriptionType: row.subscription_type,
      formCompletionPercentage: row.form_completion_percentage || 0,
      changesGazetteFile: docs?.changesGazetteFile ?? null,
      introLetterFile: docs?.introLetterFile ?? null,
    };
  });
}

function writeAccountInsideTx(
  db: ReturnType<typeof getDb>,
  acc: LegalAccount
) {
  db.prepare(`
    INSERT INTO legal_accounts (
      id, date, expert, last_status, last_updated_by, last_updated_at, phase,
      profile_url, admin_name, company_name, signers, signers_rules,
      rejection_reason, rejection_updated_at, prowal,
      expert_signature_email_sent_date, user_signed_email_received_date, wallex_signed_contract_sent_date,
      national_id, registration_number, registration_date, company_type,
      postal_code, company_phone, company_address, iban, account_number,
      bank_name, economic_code, newspaper_number, gazette_verified,
      subscription_type, form_completion_percentage, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(id) DO UPDATE SET
      date = excluded.date,
      expert = excluded.expert,
      last_status = excluded.last_status,
      last_updated_by = excluded.last_updated_by,
      last_updated_at = excluded.last_updated_at,
      phase = excluded.phase,
      profile_url = excluded.profile_url,
      admin_name = excluded.admin_name,
      company_name = excluded.company_name,
      signers = excluded.signers,
      signers_rules = excluded.signers_rules,
      rejection_reason = excluded.rejection_reason,
      rejection_updated_at = excluded.rejection_updated_at,
      prowal = excluded.prowal,
      expert_signature_email_sent_date = excluded.expert_signature_email_sent_date,
      user_signed_email_received_date = excluded.user_signed_email_received_date,
      wallex_signed_contract_sent_date = excluded.wallex_signed_contract_sent_date,
      national_id = excluded.national_id,
      registration_number = excluded.registration_number,
      registration_date = excluded.registration_date,
      company_type = excluded.company_type,
      postal_code = excluded.postal_code,
      company_phone = excluded.company_phone,
      company_address = excluded.company_address,
      iban = excluded.iban,
      account_number = excluded.account_number,
      bank_name = excluded.bank_name,
      economic_code = excluded.economic_code,
      newspaper_number = excluded.newspaper_number,
      gazette_verified = excluded.gazette_verified,
      subscription_type = excluded.subscription_type,
      form_completion_percentage = excluded.form_completion_percentage,
      updated_at = datetime('now')
  `).run(
    acc.id,
    acc.date || "",
    acc.expert || "",
    acc.lastStatus || "",
    acc.lastUpdatedBy || "",
    acc.lastUpdatedAt || "",
    acc.phase,
    acc.profileUrl || "",
    acc.adminName || "",
    acc.companyName || "",
    acc.signers || "",
    acc.signersRules || "",
    acc.rejectionReason || "",
    acc.rejectionUpdatedAt || "",
    acc.prowal || "",
    acc.expertSignatureEmailSentDate || "",
    acc.userSignedEmailReceivedDate || "",
    acc.wallexSignedContractSentDate || "",
    acc.nationalId || "",
    acc.registrationNumber || "",
    acc.registrationDate || "",
    acc.companyType || "",
    acc.postalCode || "",
    acc.companyPhone || "",
    acc.companyAddress || "",
    acc.iban || "",
    acc.accountNumber || "",
    acc.bankName || "",
    acc.economicCode || "",
    acc.newspaperNumber || "",
    acc.gazetteVerified ? 1 : 0,
    acc.subscriptionType === "vip" ? "vip" : "standard",
    acc.formCompletionPercentage || 0
  );

  // Sync call logs
  db.prepare("DELETE FROM call_logs WHERE account_id = ?").run(acc.id);
  const insertCall = db.prepare(`
    INSERT INTO call_logs (account_id, call_date, expert, status, result, recall_interval)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const log of acc.callLogs || []) {
    insertCall.run(
      acc.id,
      log.date || "",
      log.expert || "",
      log.status || "",
      log.result || "",
      log.recallInterval || ""
    );
  }

  // Sync signatories
  db.prepare("DELETE FROM account_signatories WHERE account_id = ?").run(acc.id);
  const insertSig = db.prepare(`
    INSERT INTO account_signatories (account_id, member_id, full_name, national_id, role)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const sig of acc.signatories || []) {
    insertSig.run(
      acc.id,
      sig.id || "",
      sig.fullName || "",
      sig.nationalId || "",
      sig.role || ""
    );
  }

  // Sync documents (preserve existing data_url if omitted)
  const syncDoc = (kind: "changes_gazette" | "intro_letter", doc?: UploadedDocument | null) => {
    if (!doc) {
      db.prepare("DELETE FROM account_documents WHERE account_id = ? AND doc_kind = ?").run(
        acc.id,
        kind
      );
      return;
    }
    db.prepare(`
      INSERT INTO account_documents (account_id, doc_kind, name, size, mime_type, data_url, upload_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(account_id, doc_kind) DO UPDATE SET
        name = excluded.name,
        size = excluded.size,
        mime_type = excluded.mime_type,
        data_url = COALESCE(excluded.data_url, account_documents.data_url),
        upload_date = excluded.upload_date
    `).run(
      acc.id,
      kind,
      doc.name,
      doc.size || "",
      doc.type || "",
      doc.dataUrl ?? null,
      doc.uploadDate || ""
    );
  };

  syncDoc("changes_gazette", acc.changesGazetteFile);
  syncDoc("intro_letter", acc.introLetterFile);
}

export function upsertLegalAccount(
  rawAccount: unknown,
  actor?: { username: string; role: string }
): LegalAccount | null {
  const acc = sanitizeAccount(rawAccount);
  if (!acc) return null;

  const db = getDb();
  db.exec("BEGIN");
  try {
    writeAccountInsideTx(db, acc);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  logAuditEvent({
    actorUsername: actor?.username,
    actorRole: actor?.role,
    action: "UPSERT_ACCOUNT",
    entityType: "legal_accounts",
    entityId: acc.id,
    details: `Saved company: ${acc.companyName || acc.id}`,
  });

  return acc;
}

export function replaceAllLegalAccounts(
  rawList: unknown,
  actor?: { username: string; role: string }
): LegalAccount[] {
  if (!Array.isArray(rawList)) {
    throw new Error("accounts must be an array");
  }

  const sanitized: LegalAccount[] = [];
  const seenIds = new Set<string>();
  for (const item of rawList.slice(0, 5000)) {
    const acc = sanitizeAccount(item);
    if (!acc || seenIds.has(acc.id)) continue;
    seenIds.add(acc.id);
    sanitized.push(acc);
  }

  const db = getDb();
  db.exec("BEGIN");
  try {
    for (const acc of sanitized) {
      writeAccountInsideTx(db, acc);
    }

    // Remove records that are no longer in the authoritative updated list
    if (sanitized.length === 0) {
      db.exec("DELETE FROM legal_accounts");
    } else {
      const existingRows = db
        .prepare("SELECT id FROM legal_accounts")
        .all() as unknown as { id: string }[];
      const delStmt = db.prepare("DELETE FROM legal_accounts WHERE id = ?");
      for (const row of existingRows) {
        if (!seenIds.has(row.id)) {
          delStmt.run(row.id);
        }
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  logAuditEvent({
    actorUsername: actor?.username,
    actorRole: actor?.role,
    action: "SYNC_ACCOUNTS",
    entityType: "legal_accounts",
    entityId: null,
    details: `Synchronized ${sanitized.length} legal accounts`,
  });

  return getAllLegalAccounts({ includeDocumentData: true });
}

export function deleteLegalAccount(
  id: string,
  actor?: { username: string; role: string }
): boolean {
  const cleanId = safeStr(id, 128).trim();
  if (!cleanId) return false;

  const db = getDb();
  const res = db.prepare("DELETE FROM legal_accounts WHERE id = ?").run(cleanId);
  const deleted = Number(res.changes) > 0;

  if (deleted) {
    logAuditEvent({
      actorUsername: actor?.username,
      actorRole: actor?.role,
      action: "DELETE_ACCOUNT",
      entityType: "legal_accounts",
      entityId: cleanId,
      details: `Deleted legal account ${cleanId}`,
    });
  }

  return deleted;
}

export function mergeLegacyAccounts(
  rawList: unknown,
  actor?: { username: string; role: string }
): { accounts: LegalAccount[]; added: number; merged: number } {
  if (!Array.isArray(rawList)) {
    throw new Error("accounts must be an array");
  }

  const normalizeKey = (acc: LegalAccount): string => {
    const cleanName = (acc.companyName || "")
      .toLowerCase()
      .trim()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[ي]/g, "ی")
      .replace(/[ك]/g, "ک")
      .replace(/[ة]/g, "ه")
      .replace(/[آإأٱ]/g, "ا")
      .replace(/[\u200B-\u200D\uFEFF\u200C]/g, " ")
      .replace(/\s+/g, " ");
    const cleanNat = (acc.nationalId || "").replace(/\D/g, "");
    if (cleanName && cleanName !== "نام شرکت") return `comp_${cleanName}`;
    if (cleanNat.length === 11) return `nat_${cleanNat}`;
    return `id_${acc.id}`;
  };

  const existingList = getAllLegalAccounts({ includeDocumentData: true });
  const byKey = new Map<string, LegalAccount>();
  for (const acc of existingList) {
    byKey.set(normalizeKey(acc), acc);
  }

  let added = 0;
  let merged = 0;
  const toWrite: LegalAccount[] = [];

  for (const item of rawList.slice(0, 5000)) {
    const incoming = sanitizeAccount(item);
    if (!incoming) continue;
    const key = normalizeKey(incoming);
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, incoming);
      toWrite.push(incoming);
      added++;
      continue;
    }

    // Merge non-empty fields & deduplicated call logs / signatories without wiping existing SQLite data
    const mergedCalls = [...(existing.callLogs || [])];
    let changed = false;
    for (const log of incoming.callLogs || []) {
      const dup = mergedCalls.some(
        (l) => l.date === log.date && l.expert === log.expert && l.result === log.result
      );
      if (!dup) {
        mergedCalls.push(log);
        changed = true;
      }
    }

    const mergedSigs = [...(existing.signatories || [])];
    for (const sig of incoming.signatories || []) {
      const dup = mergedSigs.some(
        (s) => s.fullName === sig.fullName && s.nationalId === sig.nationalId
      );
      if (!dup) {
        mergedSigs.push(sig);
        changed = true;
      }
    }

    const phaseRank = (p: StatusPhase) => (p === "approved" ? 3 : p === "processing" ? 2 : 1);
    const nextPhase =
      phaseRank(incoming.phase) > phaseRank(existing.phase) ? incoming.phase : existing.phase;
    if (nextPhase !== existing.phase) changed = true;

    const fillIfEmpty = (curr: string | undefined, next: string | undefined): string => {
      if (curr && curr.trim()) return curr;
      if (next && next.trim()) {
        changed = true;
        return next;
      }
      return curr || "";
    };

    const pickDoc = (curr?: UploadedDocument | null, next?: UploadedDocument | null) => {
      if (curr?.dataUrl) return curr;
      if (next && (!curr || next.dataUrl)) {
        changed = true;
        return next;
      }
      return curr ?? null;
    };

    const combined: LegalAccount = {
      ...existing,
      lastStatus:
        existing.lastStatus && existing.lastStatus !== "در انتظار تکمیل توسط کاربر"
          ? existing.lastStatus
          : fillIfEmpty(existing.lastStatus, incoming.lastStatus),
      phase: nextPhase,
      rejectionReason: fillIfEmpty(existing.rejectionReason, incoming.rejectionReason),
      rejectionUpdatedAt: fillIfEmpty(existing.rejectionUpdatedAt, incoming.rejectionUpdatedAt),
      prowal: fillIfEmpty(existing.prowal, incoming.prowal),
      signers: fillIfEmpty(existing.signers, incoming.signers),
      signersRules: fillIfEmpty(existing.signersRules, incoming.signersRules),
      nationalId: fillIfEmpty(existing.nationalId, incoming.nationalId),
      registrationNumber: fillIfEmpty(existing.registrationNumber, incoming.registrationNumber),
      registrationDate: fillIfEmpty(existing.registrationDate, incoming.registrationDate),
      companyType: fillIfEmpty(existing.companyType, incoming.companyType),
      postalCode: fillIfEmpty(existing.postalCode, incoming.postalCode),
      companyPhone: fillIfEmpty(existing.companyPhone, incoming.companyPhone),
      companyAddress: fillIfEmpty(existing.companyAddress, incoming.companyAddress),
      iban: fillIfEmpty(existing.iban, incoming.iban),
      accountNumber: fillIfEmpty(existing.accountNumber, incoming.accountNumber),
      bankName: fillIfEmpty(existing.bankName, incoming.bankName),
      economicCode: fillIfEmpty(existing.economicCode, incoming.economicCode),
      newspaperNumber: fillIfEmpty(existing.newspaperNumber, incoming.newspaperNumber),
      expertSignatureEmailSentDate: fillIfEmpty(
        existing.expertSignatureEmailSentDate,
        incoming.expertSignatureEmailSentDate
      ),
      userSignedEmailReceivedDate: fillIfEmpty(
        existing.userSignedEmailReceivedDate,
        incoming.userSignedEmailReceivedDate
      ),
      wallexSignedContractSentDate: fillIfEmpty(
        existing.wallexSignedContractSentDate,
        incoming.wallexSignedContractSentDate
      ),
      gazetteVerified: Boolean(existing.gazetteVerified || incoming.gazetteVerified),
      subscriptionType:
        existing.subscriptionType === "vip" || incoming.subscriptionType === "vip"
          ? "vip"
          : "standard",
      formCompletionPercentage: Math.max(
        existing.formCompletionPercentage || 0,
        incoming.formCompletionPercentage || 0
      ),
      callLogs: mergedCalls,
      signatories: mergedSigs.length > 0 ? mergedSigs : undefined,
      changesGazetteFile: pickDoc(existing.changesGazetteFile, incoming.changesGazetteFile),
      introLetterFile: pickDoc(existing.introLetterFile, incoming.introLetterFile),
    };

    if (changed) {
      byKey.set(key, combined);
      toWrite.push(combined);
      merged++;
    }
  }

  if (toWrite.length > 0) {
    const db = getDb();
    db.exec("BEGIN");
    try {
      for (const acc of toWrite) {
        writeAccountInsideTx(db, acc);
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }

    logAuditEvent({
      actorUsername: actor?.username,
      actorRole: actor?.role,
      action: "MIGRATE_LOCAL_STORAGE",
      entityType: "legal_accounts",
      entityId: null,
      details: `Migrated from browser localStorage: ${added} added, ${merged} merged`,
    });
  }

  return {
    accounts: getAllLegalAccounts({ includeDocumentData: true }),
    added,
    merged,
  };
}
