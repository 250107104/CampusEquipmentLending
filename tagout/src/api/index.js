// Единая точка входа в API. Страницы импортируют только отсюда:
//   import { api } from '../api';
// Чтобы подключить настоящий бэкенд, Студенту 4 достаточно поменять этот файл.
export * as api from './mockApi.js';
export { ApiError, CATEGORIES, CONDITIONS, ASSET_TAG_PATTERN } from './mockApi.js';
