import { AuthModalState, AuthModalActions } from './types';

export const authModalReducer = (
  state: AuthModalState,
  action: AuthModalActions
): AuthModalState => {
  switch (action.type) {
    case 'OPEN_MODAL':
      return {
        ...state,
        isOpen: true,
      };

    case 'CLOSE_MODAL':
      return {
        ...state,
        isOpen: false,
      };
    default:
      return state;
  }
};
