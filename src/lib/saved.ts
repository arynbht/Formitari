import type { AppState } from '../types'

/**
 * The shape of saved data; data without a version is 1. A new optional field doesn't change it: older apps keep fields they don't know. Raise it only
 * when an older app would misread the data, and write it into what the store saves, and add the step in readSaved that brings the older shape up to it.
 */
const SAVED_VERSION = 1

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string'
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const listOf = (v: unknown, each: (x: unknown) => boolean) => Array.isArray(v) && v.every(each)
const maybe = (v: unknown, check: (x: unknown) => boolean) => v === undefined || v === null || check(v)

// JSON turns a number that isn't one into null, and the app has always coped with that.
const isSet = (v: unknown) => isObject(v) && maybe(v.weight, isNumber) && maybe(v.reps, isNumber)
const isWorkedExercise = (v: unknown) => isObject(v) && isText(v.exerciseId) && listOf(v.planned, isSet) && listOf(v.performed, isSet)
const isRecord = (v: unknown) =>
  isObject(v) && isText(v.id) && isText(v.date) && isText(v.name) && listOf(v.exercises, isWorkedExercise) && maybe(v.extras, x => listOf(x, isObject))

const isCustomExercise = (v: unknown) => isObject(v) && isText(v.exerciseId) && isNumber(v.sets) && isNumber(v.reps)
const isCustomDay = (v: unknown) =>
  isObject(v) && (v.kind === 'rest' || v.kind === 'stretch' || (v.kind === 'workout' && isText(v.name) && listOf(v.exercises, isCustomExercise)))
const isSavedDay = (v: unknown) => isObject(v) && isText(v.id) && isText(v.name) && listOf(v.exercises, isCustomExercise)
const isCustomWeek = (v: unknown) =>
  isObject(v) && listOf(v.days, isCustomDay) && (v.days as unknown[]).length === 7 && isNumber(v.editedAt) && maybe(v.saved, x => listOf(x, isSavedDay))

const isProfile = (v: unknown) =>
  isObject(v) && isNumber(v.daysPerWeek) && isNumber(v.sessionMinutes) && maybe(v.bodyweightKg, isNumber) &&
  isText(v.goal) && isText(v.experience) && Array.isArray(v.equipment) && maybe(v.custom, isCustomWeek)

/**
 * Whether the app can run on this data. It asks only for what a screen would crash without, so data saved by any earlier
 * version passes.
 */
export function checkSaved(v: unknown): v is AppState {
  return isObject(v) && listOf(v.history, isRecord) && maybe(v.profile, isProfile) && maybe(v.current, isRecord) &&
    maybe(v.cursor, isNumber) && maybe(v.version, x => isNumber(x) && x <= SAVED_VERSION) &&
    maybe(v.bodyLog, x => listOf(x, e => isObject(e) && isText(e.date) && maybe(e.kg, isNumber))) &&
    maybe(v.moves, x => listOf(x, m => isObject(m) && isText(m.date) && isNumber(m.minutes)))
}

export function readSaved(text: string): { ok: true; state: AppState } | { ok: false } {
  try {
    const v: unknown = JSON.parse(text)
    return checkSaved(v) ? { ok: true, state: v } : { ok: false }
  } catch { return { ok: false } }
}
