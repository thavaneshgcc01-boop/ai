import React, { useState } from 'react';
import { Send, Check, Copy, Download, Upload, Globe, Bell, FileText, CheckCircle2, ShieldAlert } from 'lucide-react';
import { AlertState, WebhookConfig, WebhookDispatchEvent, WebhookServiceType, Reading } from '../types';
import { formatWebhookPayload, simulateWebhookDispatch } from '../lib/webhookDispatcher';

interface IntegrationPanelProps {
  currentState: AlertState;
  currentCount: number;
  threshold: number;
  forecastSeconds: number | null;
  slope: number;
  onExportCSV: () => void;
  onExportJSON: () => void;
  onImportReadings: (readings: Reading[]) => void;
}

export const IntegrationPanel: React.FC<IntegrationPanelProps> = ({
  currentState,
  currentCount,
  threshold,
  forecastSeconds,
  slope,
  onExportCSV,
  onExportJSON,
  onImportReadings,
}) => {
  const [selectedService, setSelectedService] = useState<WebhookServiceType>('pagerduty');
  const [copied, setCopied] = useState<boolean>(false);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [dispatchHistory, setDispatchHistory] = useState<WebhookDispatchEvent[]>([]);
  const [importText, setImportText] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);

  const webhookConfig: Partial<WebhookConfig> = {
    service: selectedService,
    channelName: '#sre-queue-alerts',
    routingKey: 'pd-prod-key-839fbc',
    endpointUrl: selectedService === 'pagerduty'
      ? 'https://events.pagerduty.com/v2/enqueue'
      : selectedService === 'slack'
      ? 'https://hooks.slack.com/services/T00/B00/X00'
      : 'https://api.internal-cloud.io/v1/queue-webhooks',
    enabled: true,
  };

  const payload = formatWebhookPayload(
    selectedService,
    currentState,
    {
      count: currentCount,
      threshold,
      forecast_seconds: forecastSeconds,
      slope,
      timestamp: Date.now() / 1000,
    },
    webhookConfig
  );

  const payloadString = JSON.stringify(payload, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(payloadString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestDispatch = async () => {
    setIsDispatching(true);
    try {
      const result = await simulateWebhookDispatch(selectedService, payload);
      setDispatchHistory(prev => [result, ...prev.slice(0, 9)]);
    } finally {
      setIsDispatching(false);
    }
  };

  const handleParseAndImport = () => {
    setImportError(null);
    if (!importText.trim()) {
      setImportError('Please paste JSON or CSV text to import.');
      return;
    }

    try {
      const text = importText.trim();
      let imported: Reading[] = [];

      if (text.startsWith('{') || text.startsWith('[')) {
        // Parse as JSON
        const parsed = JSON.parse(text);
        const rawReadings = Array.isArray(parsed) ? parsed : parsed.readings;
        if (!Array.isArray(rawReadings)) {
          throw new Error('JSON must contain an array of readings or an object with a "readings" array.');
        }
        imported = rawReadings.map((r: any) => ({
          timestamp: Number(r.timestamp || r.t || Date.now() / 1000),
          count: Number(r.count ?? r.val ?? r.waiting_count ?? 0),
        }));
      } else {
        // Parse as CSV
        const lines = text.split('\n').filter(l => l.trim().length > 0);
        const startIndex = lines[0].toLowerCase().includes('count') ? 1 : 0;
        let baseTime = Date.now() / 1000 - lines.length * 30;

        for (let i = startIndex; i < lines.length; i++) {
          const parts = lines[i].split(',').map(p => p.trim());
          if (parts.length >= 2) {
            const count = parseFloat(parts[parts.length - 1]);
            const ts = isNaN(Number(parts[parts.length - 2])) ? baseTime + i * 30 : Number(parts[parts.length - 2]);
            if (!isNaN(count)) {
              imported.push({ timestamp: ts, count });
            }
          } else if (parts.length === 1) {
            const count = parseFloat(parts[0]);
            if (!isNaN(count)) {
              imported.push({ timestamp: baseTime + i * 30, count });
            }
          }
        }
      }

      if (imported.length === 0) {
        throw new Error('No valid readings could be parsed from the provided input.');
      }

      onImportReadings(imported);
      setImportText('');
      setImportError(null);
    } catch (err: any) {
      setImportError(err.message || 'Failed to parse input data.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <Globe className="w-3.5 h-3.5" />
              <span>Production Alert Dispatcher & Telemetry Engine (Review 2 Milestone)</span>
            </div>
            <h2 className="text-xl font-bold text-slate-100 tracking-tight">
              Enterprise Webhook Integrations & Telemetry Portability
            </h2>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              Dispatch structured alert payloads to PagerDuty Events API v2, Slack Incoming Webhooks, or custom HTTP endpoints.
              Export production telemetry traces to CSV/JSON or import historical message broker logs.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium hover:bg-slate-750 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={onExportJSON}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 text-xs font-medium hover:bg-slate-750 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Webhook Payload Inspector */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-slate-200">
                  Target Alert Service Dispatcher
                </h3>
              </div>

              {/* Service Format Toggle */}
              <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
                {(['pagerduty', 'slack', 'generic'] as WebhookServiceType[]).map((svc) => (
                  <button
                    key={svc}
                    onClick={() => setSelectedService(svc)}
                    className={`px-3 py-1 rounded text-xs font-medium capitalize transition-all ${
                      selectedService === svc
                        ? 'bg-indigo-600 text-white shadow-sm font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {svc === 'pagerduty' ? 'PagerDuty v2' : svc === 'slack' ? 'Slack Webhook' : 'Generic JSON'}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Endpoint Info */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono">
              <div className="flex items-center gap-2 text-slate-400 truncate">
                <span className="text-indigo-400 font-bold">POST</span>
                <span className="text-slate-300 truncate">{webhookConfig.endpointUrl}</span>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                Active State: {currentState.toUpperCase()}
              </span>
            </div>

            {/* Code Block with Payload */}
            <div className="relative">
              <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-80 leading-relaxed">
                {payloadString}
              </pre>
              <div className="absolute top-3 right-3 flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="p-1.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors"
                  title="Copy payload JSON"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-400">
                Payload automatically updates as queue length and regression slope change.
              </span>
              <button
                onClick={handleTestDispatch}
                disabled={isDispatching}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition-colors shadow-sm disabled:opacity-50"
              >
                <Send className={`w-3.5 h-3.5 ${isDispatching ? 'animate-spin' : ''}`} />
                <span>{isDispatching ? 'Transmitting...' : 'Dispatch Test Alert'}</span>
              </button>
            </div>
          </div>

          {/* Dispatch Event Log */}
          {dispatchHistory.length > 0 && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Recent Dispatches (Simulation Log)
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {dispatchHistory.map((d) => (
                  <div
                    key={d.id}
                    className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs font-mono"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-semibold text-slate-200 capitalize">{d.service}</span>
                      <span className="text-slate-500 text-[11px]">{new Date(d.timestamp * 1000).toLocaleTimeString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        HTTP {d.statusCode} OK
                      </span>
                      <span className="text-slate-500 text-[10px]">{d.id}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Historical Data Import */}
        <div className="space-y-4">
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-slate-200">
                Import Telemetry Dataset
              </h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Inject external historical queue traces (e.g. from RabbitMQ, AWS SQS, or Kafka consumer logs) into the monitor to verify alert rules against real outages.
            </p>

            <div className="space-y-2">
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste CSV (count or timestamp,count) or JSON [{ timestamp, count }]"
                rows={7}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500 resize-none"
              />
              {importError && (
                <div className="p-2 rounded bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}
            </div>

            <button
              onClick={handleParseAndImport}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition-colors shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Load & Ingest Telemetry Trace</span>
            </button>

            <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-[11px] text-slate-400">
              <div className="font-semibold text-slate-300">Supported Formats:</div>
              <div>• Simple comma list: <code className="text-indigo-300 font-mono">3, 4, 6, 12, 18, 22</code></div>
              <div>• Multi-column CSV: <code className="text-indigo-300 font-mono">timestamp,count</code></div>
              <div>• Exported Monitor JSON dataset</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
