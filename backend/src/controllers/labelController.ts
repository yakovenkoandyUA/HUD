import { Request, Response } from 'express'
import Label from '../models/Label'
import SprintTask from '../models/SprintTask'
import { User } from '../models/User'
import { BASE_LABELS_VERSION, planBaseLabelSync } from '../utils/baseLabels'

/** One-time per user (per BASE_LABELS_VERSION): drop unused legacy defaults, add missing base colors. */
async function ensureBaseLabels(userId: string): Promise<void> {
  const claimed = await User.updateOne(
    { _id: userId, baseLabelsVersion: { $lt: BASE_LABELS_VERSION } },
    { $set: { baseLabelsVersion: BASE_LABELS_VERSION } },
  )
  if (claimed.modifiedCount === 0) return
  try {
    await syncBaseLabels(userId)
  } catch (err) {
    // release the claim so the next request retries
    await User.updateOne({ _id: userId }, { $set: { baseLabelsVersion: BASE_LABELS_VERSION - 1 } })
    throw err
  }
}

async function syncBaseLabels(userId: string): Promise<void> {
  const [labels, usedIds] = await Promise.all([
    Label.find({ userId }).lean(),
    SprintTask.distinct('labels', { userId }),
  ])
  const plan = planBaseLabelSync(
    labels.map(l => ({ id: String(l._id), title: l.title, color: l.color })),
    new Set(usedIds.map(String)),
  )
  if (plan.deleteIds.length) await Label.deleteMany({ _id: { $in: plan.deleteIds }, userId })
  if (plan.createColors.length) await Label.insertMany(plan.createColors.map(color => ({ title: '', color, userId })))
}

export async function getLabels(req: Request, res: Response): Promise<void> {
  await ensureBaseLabels(req.userId!)
  const items = await Label.find({ userId: req.userId }).sort({ createdAt: 1 })
  res.json(items)
}

export async function createLabel(req: Request, res: Response): Promise<void> {
  const item = await Label.create({ ...req.body, userId: req.userId })
  res.status(201).json(item)
}

export async function updateLabel(req: Request, res: Response): Promise<void> {
  const item = await Label.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    req.body,
    { new: true }
  )
  if (!item) { res.status(404).json({ error: 'Not found' }); return }
  res.json(item)
}

export async function removeLabel(req: Request, res: Response): Promise<void> {
  await Label.findOneAndDelete({ _id: req.params.id, userId: req.userId })
  res.status(204).end()
}
