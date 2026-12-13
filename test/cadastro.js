import { check, sleep } from 'k6';
import { novoUsuario } from '../helpers/dados.js';
import { registrarUsuario, loginDoUsuario } from '../services/auth.js';

export default function cadastro() {

//Gerar um novo usuário
  const usuario = novoUsuario(); 

  //Cadastrar um novo usuário e verificar se o cadastro foi bem-sucedido
  const cadastro = registrarUsuario(usuario);
  check(cadastro, { 'cadastro 201': (r) => r.status === 201 });
  sleep(1);

  //Fazer login com o usuário recém-cadastrado e verificar se o login foi bem-sucedido
  const res = loginDoUsuario(usuario.email, usuario.password);
  check(res, {
    'login 200': (r) => r.status === 200,
    'tem token': (r) => r.json('token') !== undefined,
  });
  sleep(1);
}