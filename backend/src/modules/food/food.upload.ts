import multer from "multer";
import { AppError } from "../../common/app-error.js";

export const upload = multer({
  storage: multer.diskStorage({
    destination: "./uploads",
    filename: (_req, file, done) => done(null, `${Date.now()}${file.originalname}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, done) {
    if (!/\.(jpg|jpeg|png)$/.test(file.originalname)) {
      return done(new AppError(400, "Only image files are allowed"));
    }
    done(null, true);
  },
});
