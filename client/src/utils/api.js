import axios from 'axios'

// Get API base URL - use proxy in dev (empty string), production URL in env
const getApiBase = () => {
  return import.meta.env.VITE_API_BASE_URL || ''  // Empty uses Vite proxy
}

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