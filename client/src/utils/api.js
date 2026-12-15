import axios from 'axios'
import { getApiBase } from './env'

// Create axios instance with auth headers
export const getAuthHeaders = () => {
  const token = localStorage.getItem('token')
  return {
    Authorization: token ? `Bearer ${token}` : '',
    'Content-Type': 'application/json'
  }
}

// API helpers
export const apiGet = (endpoint) => axios.get(endpoint, { headers: getAuthHeaders() })
export const apiPost = (endpoint, data) => axios.post(endpoint, data, { headers: getAuthHeaders() })

// Login
export const login = async (email, password) => {
  const apiBase = getApiBase()
  const response = await axios.post(`${apiBase}/auth/login`, { email, password })
  return response.data
}