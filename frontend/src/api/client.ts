import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 30000,
});

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem("auth_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const apiGet = async <T = any,>(path: string): Promise<T> => {
  const { data } = await api.get(path);
  return data;
};
export const apiPost = async <T = any,>(path: string, body: any): Promise<T> => {
  const { data } = await api.post(path, body);
  return data;
};
export const apiPut = async <T = any,>(path: string, body: any): Promise<T> => {
  const { data } = await api.put(path, body);
  return data;
};
export const apiDel = async <T = any,>(path: string): Promise<T> => {
  const { data } = await api.delete(path);
  return data;
};

export const BACKEND_URL = BASE_URL;
