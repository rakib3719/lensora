import { Router } from 'express';

import { verifyAuth } from '../../middlewares/auth';
import { uploadSingleImage } from '../../middlewares/upload';
import validateRequest from '../../middlewares/validateRequest';
import { deleteImage, uploadImage } from './users.controller';
import { deleteUploadedImageSchema } from './users.validation';

const uploadsRouter = Router();

uploadsRouter.use(verifyAuth);

uploadsRouter.post('/image', uploadSingleImage('file'), uploadImage);
uploadsRouter.delete('/image', validateRequest(deleteUploadedImageSchema), deleteImage);

export default uploadsRouter;
