import {
  runMonitorProbe,
  type ProbeExecutionResult,
  type ProbeRunnerParams,
} from '../../lib/probe-runner.js';

export type HealthCheckEventPayload = ProbeRunnerParams;
export type HealthCheckExecutionResult = ProbeExecutionResult;

export const executeHealthCheck = runMonitorProbe;

export const handler = async (event: HealthCheckEventPayload): Promise<void> => {
  await runMonitorProbe(event);
};
