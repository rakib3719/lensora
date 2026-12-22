import { Router } from 'express';

import { getCategories } from './studios.controller';

const categoriesRouter = Router();

categoriesRouter.get('/', getCategories);

export default categoriesRouter;
