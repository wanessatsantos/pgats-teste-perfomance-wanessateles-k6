import http from 'k6/http';
import { BASE_URL } from '../utils/config.js';


const opcoes = { headers: { 'Content-Type': 'application/json' } };

export function registrarUsuario(usuario) {
  return http.post(`${BASE_URL}/auth/register`, JSON.stringify(usuario), { ...opcoes, tags: { name: 'cadastro' } });
}

export function loginDoUsuario(email, password) {
  return http.post(`${BASE_URL}/auth/login`, JSON.stringify({ email, password }), { ...opcoes, tags: { name: 'login' } });
}