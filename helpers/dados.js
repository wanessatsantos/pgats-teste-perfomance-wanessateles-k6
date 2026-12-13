// Função para gerar um novo usuário com dados únicos
export function novoUsuario() {
  const id = `${Date.now()}_${__VU}_${__ITER}`;
  return { name: `Usuario ${id}`, 
           email: `user_${id}@teste.com`,
           password: '123456' 
        };
}