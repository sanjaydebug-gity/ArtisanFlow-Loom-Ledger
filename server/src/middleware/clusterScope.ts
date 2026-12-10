import type { NextFunction, Request, Response } from 'express';
import { ClusterModel, UserModel } from '../db/models/index.js';
import { AppError } from '../utils/response.js';

async function resolveUserClusterIds(req: Request): Promise<string[]> {
  if (!req.user) return [];
  const jwtIds = req.user.clusterIds ?? [];
  const [userDoc, createdClusters] = await Promise.all([
    UserModel.findOne({ id: req.user.id }).select('clusterIds').lean(),
    ClusterModel.find({ createdBy: req.user.id }).select('id').lean(),
  ]);
  const dbIds = (userDoc?.clusterIds as string[] | undefined) ?? [];
  const createdIds = createdClusters.map((c) => c.id);
  const merged = Array.from(new Set([...jwtIds, ...dbIds, ...createdIds]));
  req.user.clusterIds = merged;
  return merged;
}

export async function clusterScope(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next();
  if (req.user.role === 'super_admin' || req.user.role === 'buyer' || req.user.role === 'auditor') {
    return next();
  }

  const requestedCluster =
    (typeof req.query.clusterId === 'string' && req.query.clusterId !== 'ALL' ? req.query.clusterId : undefined) ||
    (typeof req.body?.clusterId === 'string' ? req.body.clusterId : undefined) ||
    (typeof req.params?.clusterId === 'string' ? req.params.clusterId : undefined);

  if (requestedCluster && !req.user.clusterIds.includes(requestedCluster)) {
    const freshIds = await resolveUserClusterIds(req);
    if (!freshIds.includes(requestedCluster)) {
      return next(
        new AppError(
          'FORBIDDEN',
          `Access denied for cluster ${requestedCluster}. Allowed clusters: ${freshIds.join(', ')}`,
          403,
        ),
      );
    }
  }
  return next();
}

export function buildClusterQuery(req: Request, extraFilter: Record<string, unknown> = {}) {
  const query: Record<string, unknown> = { ...extraFilter };
  const qCluster = typeof req.query.clusterId === 'string' ? req.query.clusterId : undefined;

  if (qCluster && qCluster !== 'ALL') {
    query.clusterId = qCluster;
  } else if (
    req.user &&
    req.user.role !== 'super_admin' &&
    req.user.role !== 'buyer' &&
    req.user.role !== 'auditor' &&
    req.user.clusterIds.length > 0
  ) {
    query.clusterId = { $in: req.user.clusterIds };
  }
  return query;
}

export function assertRecordClusterAccess(req: Request, recordClusterId?: string | null) {
  if (!req.user || !recordClusterId) return;
  if (req.user.role === 'super_admin' || req.user.role === 'buyer' || req.user.role === 'auditor') return;
  if (!req.user.clusterIds.includes(recordClusterId)) {
    throw new AppError('FORBIDDEN', `Cannot access record from cluster ${recordClusterId}`, 403);
  }
}
