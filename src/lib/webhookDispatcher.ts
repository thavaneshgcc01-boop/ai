import { AlertState, WebhookConfig, WebhookDispatchEvent, WebhookServiceType } from '../types';

export function formatWebhookPayload(
  service: WebhookServiceType,
  state: AlertState,
  info: {
    count: number;
    threshold: number;
    forecast_seconds: number | null;
    slope?: number;
    timestamp: number;
  },
  config: Partial<WebhookConfig>
): Record<string, unknown> {
  const timestampIso = new Date(info.timestamp * 1000).toISOString();

  if (service === 'pagerduty') {
    const severityMap: Record<AlertState, string> = {
      active_breach: 'critical',
      predicted_breach: 'warning',
      normal: 'info',
    };

    const actionMap: Record<AlertState, string> = {
      active_breach: 'trigger',
      predicted_breach: 'trigger',
      normal: 'resolve',
    };

    return {
      routing_key: config.routingKey || 'pd-live-key-sample-7f892a',
      event_action: actionMap[state],
      dedup_key: 'queue-monitor-primary-ingress',
      payload: {
        summary: `Queue Monitor: ${state.toUpperCase()} (Depth: ${info.count}, Threshold: ${info.threshold})`,
        timestamp: timestampIso,
        severity: severityMap[state],
        source: 'queue-alert-monitor.internal',
        component: 'ingress-buffer',
        group: 'infrastructure-queues',
        custom_details: {
          current_waiting_count: info.count,
          threshold: info.threshold,
          forecast_seconds_to_breach: info.forecast_seconds,
          rate_of_change_items_per_sec: info.slope ?? 0,
          detection_strategy: 'Dual-Engine Reactive Sustain + OLS Forecast',
        },
      },
    };
  }

  if (service === 'slack') {
    const colorMap: Record<AlertState, string> = {
      active_breach: '#ef4444',
      predicted_breach: '#f59e0b',
      normal: '#10b981',
    };

    const iconMap: Record<AlertState, string> = {
      active_breach: '🚨',
      predicted_breach: '⚠️',
      normal: '✅',
    };

    const etaText = info.forecast_seconds !== null
      ? `${Math.round(info.forecast_seconds)} seconds`
      : 'N/A (Stable / Draining)';

    return {
      channel: config.channelName || '#sre-queue-alerts',
      username: 'QueueAlertBot',
      attachments: [
        {
          color: colorMap[state],
          title: `${iconMap[state]} Alert State Changed: ${state.toUpperCase().replace('_', ' ')}`,
          text: `Queue telemetry alert evaluation triggered at ${timestampIso}`,
          fields: [
            { title: 'Current Depth', value: `${info.count} items`, short: true },
            { title: 'Threshold', value: `${info.threshold} items`, short: true },
            { title: 'Growth Rate', value: `${info.slope ? (info.slope * 60).toFixed(1) : 0} items/min`, short: true },
            { title: 'Forecast Breach In', value: etaText, short: true },
          ],
          footer: 'Queue Alert System v2.0 (Review 2 Milestone)',
          ts: Math.floor(info.timestamp),
        },
      ],
    };
  }

  // Generic JSON Webhook
  return {
    event_id: `evt_${Date.now()}`,
    event_type: `queue.alert.${state}`,
    timestamp: timestampIso,
    epoch: info.timestamp,
    data: {
      alert_state: state,
      waiting_count: info.count,
      threshold: info.threshold,
      projected_crossing_seconds: info.forecast_seconds,
      slope_items_per_sec: info.slope ?? 0,
    },
    system: {
      engine_version: '2.0-review2',
      framework: 'QueueAlertDualEngine',
    },
  };
}

export function simulateWebhookDispatch(
  service: WebhookServiceType,
  payload: Record<string, unknown>
): Promise<WebhookDispatchEvent> {
  return new Promise((resolve) => {
    // Simulate realistic HTTP latency (150 - 350ms)
    setTimeout(() => {
      resolve({
        id: `dispatch-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: Date.now() / 1000,
        service,
        status: 'delivered',
        statusCode: service === 'pagerduty' ? 202 : 200,
        payload,
      });
    }, 200);
  });
}
