import {
  DEFAULT_TLD_CATALOG,
  evaluateSandboxAvailability,
  normalizeDomainQuery
} from '../domain/domainLogic';
import type {
  DomainCheckResult,
  DomainOffering,
  RegistrarAdapter,
  RegistrarAdapterInfo,
  RegistrarCheckRequest,
  RegistrarCheckResponse
} from '../domain/types';

/**
 * SandboxRegistrarAdapter simulates domain lookup locally without contacting
 * Cloudflare, ICANN, or a live EPP registrar. Replace or extend with a live
 * RegistrarAdapter implementation once Registrar API credentials and Payment
 * Gateway webhooks are provisioned.
 */
export class SandboxRegistrarAdapter implements RegistrarAdapter {
  getInfo(): RegistrarAdapterInfo {
    return {
      adapterName: 'SandboxRegistrarAdapter',
      mode: 'sandbox',
      liveRegistrarConnected: false,
      paymentGatewayConnected: false,
      disclaimer:
        'ระบบเริ่มต้นอยู่ในโหมด Sandbox: ผลตรวจความว่างเป็นการจำลอง ไม่ใช่การตรวจสอบแบบ Real-time กับ Cloudflare หรือ Registrar จริง และยังไม่มีการจดทะเบียนหรือชำระเงินจริง'
    };
  }

  async checkAvailability(req: RegistrarCheckRequest): Promise<RegistrarCheckResponse> {
    const { label, requestedTld } = normalizeDomainQuery(req.query);
    const sourceCatalog: DomainOffering[] =
      req.catalog.length > 0
        ? req.catalog.filter((item) => item.active)
        : DEFAULT_TLD_CATALOG.map((item) => ({ ...item }));

    const filteredCatalog =
      req.tlds && req.tlds.length > 0
        ? sourceCatalog.filter((item) => req.tlds!.includes(item.tld))
        : sourceCatalog;

    // Sort requested TLD first when user typed a full domain like brand.co.th
    const orderedCatalog = [...filteredCatalog].sort((a, b) => {
      if (requestedTld && a.tld === requestedTld) return -1;
      if (requestedTld && b.tld === requestedTld) return 1;
      return 0;
    });

    const results: DomainCheckResult[] = orderedCatalog.map((item) => {
      const domainName = label ? `${label}${item.tld}` : '';
      const evaluation = label
        ? evaluateSandboxAvailability(label, item.tld)
        : { available: false, reason: 'กรุณากรอกชื่อโดเมนเพื่อตรวจสอบ' };

      return {
        domainName,
        tldId: item.id,
        tld: item.tld,
        available: evaluation.available,
        statusLabel: evaluation.available ? 'ว่าง (Sandbox)' : 'ไม่ว่าง (Sandbox)',
        reason: evaluation.reason,
        registerPriceThb: item.registerPriceThb,
        renewPriceThb: item.renewPriceThb,
        privacyIncluded: item.privacyIncluded,
        isSandbox: true
      };
    });

    return {
      normalizedLabel: label,
      results,
      adapter: this.getInfo()
    };
  }
}

export const registrarAdapter: RegistrarAdapter = new SandboxRegistrarAdapter();
