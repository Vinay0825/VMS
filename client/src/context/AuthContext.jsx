import React, { createContext, useContext, useEffect, useState } from 'react'
import axios from 'axios'

const AuthContext = createContext()

// Hardcode the API endpoints - this avoids proxy issues
const API_BASE = 'http://localhost:5000/api'
const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        setUser({
          id: payload.id,
          role: payload.role,
          email: payload.email
        })
      } catch (e) {
        localStorage.removeItem('token')
      }
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    const response = await axios.post(`${API_BASE}/auth/login`, { email, password })
    const { token, user: userData } = response.data
    
    localStorage.setItem('token', token)
    setUser({
      id: userData.id,
      role: userData.role,
      email: userData.email
    })
    
    return { token, user: userData }
  }

  const logout = () => {
    localStorage.removeItem('token')
    setUser(null)
  }

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token')
    return {
      Authorization: token ? `Bearer ${token}` : '',
      'Content-Type': 'application/json'
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, getAuthHeaders }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)