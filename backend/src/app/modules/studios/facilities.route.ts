import { Router } from 'express';

import { getFacilities } from './studios.controller';

const facilitiesRouter = Router();

facilitiesRouter.get('/', getFacilities);

export default facilitiesRouter;
