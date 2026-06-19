# 🌤️ AngularWeather

> Uma plataforma inteligente de monitoramento climático com autenticação, notificações push e alertas em tempo real

![Badge Status](https://img.shields.io/badge/Status-Em%20Desenvolvimento-yellow?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
![Angular](https://img.shields.io/badge/Angular-21.2-red?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=flat-square)

---

## 📋 Sobre o Projeto

**AngularWeather** é uma plataforma full-stack de monitoramento climático moderna desenvolvida com **Angular 21** no frontend e **Node.js** no backend. Fornece dados meteorológicos em tempo real com funcionalidades avançadas de autenticação, gerenciamento de favoritos, histórico de buscas e alertas inteligentes com notificações push.

### ✨ Funcionalidades Principais

- 🔐 **Autenticação Segura**
  - Registro de usuários com validação
  - Login com JWT
  - Perfil do usuário com informações de localização (CEP, estado, bairro)
  - Gerenciamento de sessão

- 🌍 **Monitoramento Climático em Tempo Real**
  - Busca de cidades com integração Open-Meteo
  - Localização automática por GPS
  - Dados atualizados: temperatura, umidade, sensação térmica, velocidade do vento
  - Previsão horária (próximas 24 horas)
  - Previsão diária (próximos 7 dias)
  - Conversão automática de fuso horário

- ⭐ **Sistema de Favoritos Inteligente**
  - Salve cidades favoritas
  - Acesso rápido com um clique
  - Sincronização com servidor
  - Gerenciamento completo (adicionar/remover)

- 📊 **Histórico de Buscas**
  - Registro automático de até 12 buscas recentes
  - Armazenamento no servidor
  - Acesso rápido a localizações pesquisadas

- 🔔 **Alertas Inteligentes em Tempo Real**
  - ⚠️ Alertas para **chuvas fortes**
  - 🌡️ Alertas para **ondas de calor** (temperaturas acima do normal)
  - ❄️ Alertas para **frio extremo**
  - Notificações push baseadas em favoritos e histórico recente
  - Monitoramento contínuo (a cada minuto)
  - Severidade configurável (high/moderate)

- 📱 **Design Responsivo**
  - Interface adaptada para mobile, tablet e desktop
  - Desenvolvido com Tailwind CSS
  - Experiência otimizada em todos os dispositivos

---

## 🏗️ Arquitetura do Projeto

### Frontend (Angular)
- **Framework:** Angular 21.2.0 com standalone components
- **Linguagem:** TypeScript 5.9.2
- **Estilo:** Tailwind CSS 4.1.12
- **Testes:** Vitest 4.0.8
- **Reatividade:** RxJS 7.8.0

### Backend (Node.js)
- **Runtime:** Node.js com ES Modules
- **Segurança:** 
  - JWT (JSON Web Tokens)
  - PBKDF2 para hash de senhas
  - CORS configurado
- **Persistência:** JSON File System (pode ser migrado para banco de dados)
- **API Externa:** Open-Meteo para dados meteorológicos

---

## 🔗 API Utilizada

### Open-Meteo
A plataforma utiliza a **API Open-Meteo** para obter dados meteorológicos precisos e confiáveis globalmente.

**Website:** https://open-meteo.com/
**Documentação:** https://open-meteo.com/en/docs

#### Endpoints Utilizados:
- **Geocoding API** - Buscar coordenadas por nome da cidade
- **Weather API** - Obter previsão meteorológica por coordenadas

#### Vantagens da Open-Meteo:
✅ **Sem autenticação necessária** - Comece imediatamente  
✅ **Cobertura global** - Dados de qualquer lugar do mundo  
✅ **Dados em tempo real** - Informações constantemente atualizadas  
✅ **Histórico climático** - Acesso a dados históricos  
✅ **Limite generoso** - 10,000 requisições/dia (gratuito)  
✅ **CORS habilitado** - Funciona direto do navegador  

---

## 🛠️ Tecnologias Utilizadas

| Tecnologia | Versão | Propósito |
|---|---|---|
| **Angular** | 21.2.0 | Framework frontend |
| **TypeScript** | 5.9.2 | Linguagem tipada |
| **Tailwind CSS** | 4.1.12 | Estilização e layout |
| **RxJS** | 7.8.0 | Programação reativa |
| **Vitest** | 4.0.8 | Testes unitários |
| **Node.js** | 20+ | Runtime backend |
| **Express-like HTTP** | Nativo | Servidor HTTP |
| **JWT** | HS256 | Autenticação |
| **Crypto (Node.js)** | Nativo | Hash de senhas (PBKDF2) |

---

## 📸 Galeria do Projeto

Área reservada para demonstrações visuais da plataforma:

### 🎨 Interface Principal
```
[Captura de tela da página inicial com dados climáticos]
```

### 🔐 Autenticação
```
[Captura de tela do login/registro]
```

### 🌍 Busca de Cidades
```
[Captura de tela da busca com resultado de tempo]
```

### ⭐ Favoritos e Histórico
```
[Captura de tela mostrando cidades favoritas]
```

### 🔔 Alertas e Notificações
```
[Captura de tela das notificações push em ação]
```

### 📱 Responsividade
```
[Capturas em diferentes tamanhos: mobile, tablet, desktop]
```

---

## 🚀 Como Começar

### Pré-requisitos
- **Node.js** v20.0.0 ou superior
- **npm** v10.0.0 ou superior
- **Angular CLI** v21+ instalado globalmente

```bash
npm install -g @angular/cli@21
```

### Instalação

#### 1️⃣ Clone o repositório:
```bash
git clone https://github.com/MayconDMS/AngularWeather.git
cd AngularWeather
```

#### 2️⃣ Instale as dependências:

**Frontend:**
```bash
npm install
```

**Backend:**
```bash
npm --prefix backend install
```

#### 3️⃣ Inicie o servidor backend:
```bash
npm run start:api
```

O backend estará rodando em `http://localhost:3000`

#### 4️⃣ Em outro terminal, inicie o frontend:
```bash
npm start
```

O frontend estará disponível em `http://localhost:4200`

#### 5️⃣ Acesse a aplicação:
```
http://localhost:4200
```

A aplicação recarregará automaticamente quando você fizer alterações nos arquivos.

---

## 📁 Estrutura do Projeto

```
AngularWeather/
├── src/
│   ├── app/
│   │   ├── app.ts                    # Componente raiz (standalone)
│   │   ├── app.html                  # Template principal
│   │   ├── app.css                   # Estilos do app
│   │   ├── app.config.ts             # Configuração do Angular
│   │   ├── types.ts                  # Tipos TypeScript compartilhados
│   │   ├── services/
│   │   │   ├── auth.service.ts       # Autenticação e JWT
│   │   │   ├── weather.service.ts    # API de clima
│   │   │   └── notification.service.ts # Notificações push
│   │   └── [outros componentes]
│   ├── main.ts                       # Entry point
│   ├── styles.css                    # Estilos globais
│   └── index.html
├── backend/
│   ├── src/
│   │   ├── server.js                 # Servidor HTTP e rotas API
│   │   └── [utilitários]
│   ├── data/
│   │   └── db.json                   # Banco de dados JSON
│   ├── package.json
│   └── .env                          # Variáveis de ambiente
├── angular.json                      # Configuração Angular
├── tsconfig.json                     # Configuração TypeScript
├── package.json                      # Dependências frontend
└── README.md
```

---

## 🔧 Configuração

### Variáveis de Ambiente (Backend)

Crie um arquivo `.env` em `backend/`:

```env
# Servidor
PORT=3000

# JWT
JWT_SECRET=sua-chave-secreta-super-segura-aqui
```

### Build de Produção

**Frontend:**
```bash
npm run build
```

Arquivos compilados em `dist/Angular_Weather/browser/`

**Backend:**
O backend pode ser iniciado diretamente com:
```bash
node backend/src/server.js
```

---

## 📡 API Endpoints

### Autenticação
- `POST /api/auth/register` - Registrar novo usuário
- `POST /api/auth/login` - Fazer login

### Clima
- `POST /api/weather/search` - Buscar clima por cidade
- `POST /api/weather/location` - Buscar clima por GPS (latitude/longitude)

### Favoritos
- `GET /api/favorites` - Listar favoritos
- `POST /api/favorites` - Adicionar favorito
- `DELETE /api/favorites/:city` - Remover favorito

### Histórico
- `GET /api/history` - Listar histórico de buscas

### Alertas
- `GET /api/alerts` - Obter alertas ativas baseados em favoritos e histórico

---

## 🧪 Testes

### Testes Unitários

Execute com Vitest:
```bash
npm test
```

### Modo Watch

Executa testes continuamente durante desenvolvimento:
```bash
npm test -- --watch
```

---

## 💡 Exemplos de Uso

### Buscar Clima por Cidade

```typescript
// No componente
import { WeatherService } from './services/weather.service';

constructor(private weather: WeatherService) {}

searchCity(city: string) {
  this.weather.search(city).subscribe({
    next: (weather) => {
      console.log('Clima:', weather);
    },
    error: (error) => console.error(error)
  });
}
```

### Usar Localização por GPS

```typescript
useCurrentLocation() {
  navigator.geolocation.getCurrentPosition((position) => {
    const { latitude, longitude } = position.coords;
    this.weather.searchByLocation(latitude, longitude).subscribe(
      (weather) => console.log('Clima:', weather)
    );
  });
}
```

### Adicionar aos Favoritos

```typescript
addToFavorites(city: string) {
  this.weather.addFavorite(city).subscribe({
    next: (favorites) => console.log('Favoritos:', favorites)
  });
}
```

### Habilitar Notificações Push

```typescript
import { NotificationService } from './services/notification.service';

constructor(private notifications: NotificationService) {}

async enableNotifications() {
  const enabled = await this.notifications.enable();
  if (enabled) {
    console.log('Notificações ativadas!');
  }
}
```

---

## 📱 Responsividade e Compatibilidade

A plataforma foi desenvolvida com **design responsivo mobile-first**, oferecendo experiência otimizada em:

| Dispositivo | Resolução | Status |
|---|---|---|
| 📱 Celulares | 320px - 640px | ✅ Otimizado |
| 📱 Tablets | 641px - 1024px | ✅ Otimizado |
| 💻 Desktops | 1025px+ | ✅ Otimizado |

#### Navegadores Suportados:
- Chrome/Chromium 90+
- Firefox 88+
- Safari 14+
- Edge 90+

---

## 🤝 Contribuindo

Contribuições são bem-vindas! Para contribuir:

1. **Faça um Fork** do projeto
2. **Crie uma Branch** para sua feature (`git checkout -b feature/NovaFuncionalidade`)
3. **Commit suas mudanças** (`git commit -m "feat: Adiciona nova funcionalidade X"`)
4. **Push para a Branch** (`git push origin feature/NovaFuncionalidade`)
5. **Abra um Pull Request**

### Convenção de Commits
Seguimos [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` - Nova funcionalidade
- `fix:` - Correção de bug
- `docs:` - Documentação
- `style:` - Formatação
- `refactor:` - Refatoração
- `perf:` - Performance
- `test:` - Testes

---

## 📝 Licença

Este projeto está licenciado sob a **MIT License** - veja o arquivo [LICENSE](LICENSE) para mais detalhes.

Copyright © 2026 Maycon Douglas

---

## 👨‍💻 Autor

**Maycon Douglas**
- GitHub: [@MayconDMS](https://github.com/MayconDMS)
- Projeto: [AngularWeather](https://github.com/MayconDMS/AngularWeather)

---

## 🙏 Agradecimentos

- [Open-Meteo](https://open-meteo.com/) - API de dados meteorológicos gratuita
- [Angular](https://angular.io/) - Framework web moderno
- [TypeScript](https://www.typescriptlang.org/) - Linguagem tipada
- [Tailwind CSS](https://tailwindcss.com/) - Framework CSS utilitário
- [Node.js](https://nodejs.org/) - Runtime JavaScript

---

## 📧 Suporte

Tem dúvidas, sugestões ou encontrou um problema?

- 📌 Abra uma [Issue](https://github.com/MayconDMS/AngularWeather/issues)
- 💬 Participe das [Discussions](https://github.com/MayconDMS/AngularWeather/discussions)
- 📧 Entre em contato através do GitHub

---

## 🎯 Roadmap Futuro

- [ ] Integração com banco de dados real (PostgreSQL/MongoDB)
- [ ] Mais tipos de alertas climáticos
- [ ] Compartilhamento de favoritos com outros usuários
- [ ] Gráficos avançados de tendências climáticas
- [ ] Exportar dados em PDF/CSV
- [ ] Modo escuro/claro personalizável
- [ ] Suporte multi-idioma (i18n)
- [ ] Aplicativo mobile nativo (React Native/Flutter)
- [ ] Integração com redes sociais
- [ ] Dashboard administrativo

---

**Última atualização:** Junho 2026 ✨

**Status do Projeto:** 🚀 Em Desenvolvimento - Contribuições bem-vindas!