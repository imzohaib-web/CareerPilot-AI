import type { AxiosRequestConfig } from 'axios'
import { apiClient } from './apiClient'
import type { User } from '../types'

export async function fetchMe(config?: AxiosRequestConfig): Promise<User> {
  const response = await apiClient.get<User>('/api/users/me', config)
  return response.data
}
