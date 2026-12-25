import { useContext, useMemo } from 'react'
import { HonorificContext } from '../context/HonorificContext'
import { addressed } from '../utils/addressed'

export function useAddressed<T>(value: T): T {
  const honorific = useContext(HonorificContext)
  return useMemo(() => addressed(value, honorific), [value, honorific])
}
