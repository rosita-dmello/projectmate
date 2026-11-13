import axios, { AxiosRequestConfig } from 'axios';

export const fetcher = async (url: string, config?: AxiosRequestConfig) => {
  const response = await axios.get(url, config);
  return response.data;
};
