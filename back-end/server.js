const express = require("express");
const multer = require("multer");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const cors = require("cors");
const { PDFDocument, rgb, degrees } = require("pdf-lib");

const app = express();
const PORT = process.env.PORT || 3000;

// Cho phép Frontend gọi API chéo tên miền (CORS)
app.use(cors());

// Phục vụ các file tĩnh từ thư mục build của frontend
app.use(express.static(path.join(__dirname, "build")));

// Cấu hình Multer: Nơi lưu trữ và tên file
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, "uploads");
    // Tự động tạo thư mục 'uploads' nếu chưa có
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir);
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

// Khởi tạo Multer với bộ lọc thông minh hơn
const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === "image") {
      if (
        file.mimetype === "image/jpeg" ||
        file.mimetype === "image/png" ||
        file.mimetype === "image/jpg"
      ) {
        return cb(null, true);
      }
      return cb(new Error("File ảnh phải là định dạng JPG hoặc PNG!"), false);
    } else {
      if (file.mimetype === "application/pdf") {
        return cb(null, true);
      }
      return cb(new Error("Hệ thống chỉ chấp nhận file định dạng PDF!"), false);
    }
  },
});

// Hàm tiện ích: Xóa file tạm sau khi xử lý xong
const cleanupFiles = (files) => {
  files.forEach((file) => {
    if (fs.existsSync(file)) {
      fs.unlink(file, (err) => {
        if (err) console.error(`Lỗi xóa file ${file}:`, err);
      });
    }
  });
};

// API Endpoint nhận file và xử lý
app.post("/api/pdf/convert-to-word", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Vui lòng đính kèm file PDF" });
  }

  // Lấy chuỗi cấu hình trang từ Frontend (ví dụ: "1-3, 5")
  const pages = req.body.pages || "all";

  const pdfPath = req.file.path;
  const docxFilename = req.file.filename.replace(".pdf", ".docx");
  const docxPath = path.join(__dirname, "uploads", docxFilename);
  const pythonScriptPath = path.join(__dirname, "converter.py");

  // Gọi script Python và truyền thêm tham số 'pages'
  const pythonProcess = spawn("python", [
    pythonScriptPath,
    pdfPath,
    docxPath,
    pages,
  ]);

  pythonProcess.stdout.on("data", (data) => {
    console.log(`Python Output: ${data}`);
  });

  pythonProcess.stderr.on("data", (data) => {
    console.error(`Python Error: ${data}`);
  });

  pythonProcess.on("close", (code) => {
    // Nếu Python chạy lỗi (code khác 0)
    if (code !== 0) {
      cleanupFiles([pdfPath]); // Xóa file PDF gốc
      return res
        .status(500)
        .json({ error: "Quá trình chuyển đổi thất bại. Vui lòng thử lại." });
    }

    // Gửi file Word về cho client tải xuống
    res.download(docxPath, "Converted_Document.docx", (err) => {
      // Dọn dẹp cả file PDF và file Word sau khi quá trình tải hoàn tất hoặc có lỗi mạng
      cleanupFiles([pdfPath, docxPath]);
      if (err) {
        console.error("Lỗi khi truyền file về client:", err);
      }
    });
  });
});

// API: Thêm Watermark (Đóng dấu bản quyền)
app.post("/api/pdf/watermark", upload.single("file"), async (req, res) => {
  if (!req.file)
    return res.status(400).json({ error: "Vui lòng đính kèm file" });

  try {
    const watermarkText = req.body.text || "BẢN QUYỀN";
    const pdfBytesInput = fs.readFileSync(req.file.path);

    // Tải file PDF vào bộ nhớ
    const pdfDoc = await PDFDocument.load(pdfBytesInput);
    const pages = pdfDoc.getPages();

    // Lặp qua từng trang và chèn chữ mờ ở giữa trang
    pages.forEach((page) => {
      const { width, height } = page.getSize();
      page.drawText(watermarkText, {
        x: width / 2 - 150, // Căn giữa tương đối
        y: height / 2,
        size: 60,
        color: rgb(0.75, 0.75, 0.75), // Màu xám nhạt
        opacity: 0.5, // Độ mờ 50%
        rotate: degrees(-45), // Xoay chéo 45 độ
      });
    });

    // Xuất ra buffer và gửi về client
    const pdfBytesOutput = await pdfDoc.save();
    cleanupFiles([req.file.path]); // Xóa file gốc đã upload

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=watermarked.pdf",
    );
    res.send(Buffer.from(pdfBytesOutput));
  } catch (error) {
    cleanupFiles([req.file.path]);
    res
      .status(500)
      .json({ error: "Lỗi khi thêm watermark", details: error.message });
  }
});

// Bắt lỗi Multer (ví dụ: upload sai định dạng hoặc quá dung lượng)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

app.post("/api/pdf/remove-pages", upload.single("file"), async (req, res) => {
  if (!req.file)
    return res.status(400).json({ error: "Vui lòng đính kèm file" });

  try {
    // Nhận mảng các trang cần GIỮ LẠI (ví dụ: [1, 2, 5])
    // Chú ý: Frontend gửi lên mảng đếm từ 1, ta cần trừ 1 để map với index của pdf-lib (đếm từ 0)
    const pagesToKeep = JSON.parse(req.body.pagesToKeep || "[]");

    if (pagesToKeep.length === 0) {
      throw new Error("Vui lòng chọn ít nhất 1 trang để giữ lại");
    }

    const pdfDoc = await PDFDocument.load(fs.readFileSync(req.file.path));
    const newPdf = await PDFDocument.create();

    // Chỉ copy những trang người dùng muốn giữ
    const indicesToKeep = pagesToKeep.map((num) => num - 1);
    const copiedPages = await newPdf.copyPages(pdfDoc, indicesToKeep);

    copiedPages.forEach((page) => newPdf.addPage(page));

    const pdfBytesOutput = await newPdf.save();
    cleanupFiles([req.file.path]);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=split.pdf");
    res.send(Buffer.from(pdfBytesOutput));
  } catch (error) {
    cleanupFiles([req.file.path]);
    res
      .status(500)
      .json({ error: "Lỗi khi cắt trang", details: error.message });
  }
});

// ==========================================
// 3. API: Ghép nhiều file PDF (Merge)
// ==========================================
// Dùng upload.array để nhận nhiều file cùng lúc (tối đa 10 file)
app.post("/api/pdf/merge", upload.array("files", 10), async (req, res) => {
  if (!req.files || req.files.length < 2) {
    return res
      .status(400)
      .json({ error: "Vui lòng upload ít nhất 2 file để ghép" });
  }

  try {
    const mergedPdf = await PDFDocument.create();

    // Lặp qua từng file được upload
    for (const file of req.files) {
      const pdfBytes = fs.readFileSync(file.path);
      const pdf = await PDFDocument.load(pdfBytes);

      // Copy toàn bộ trang của file hiện tại vào file tổng
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    const pdfBytesOutput = await mergedPdf.save();

    // Dọn dẹp toàn bộ file rác
    const filePaths = req.files.map((f) => f.path);
    cleanupFiles(filePaths);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=merged.pdf");
    res.send(Buffer.from(pdfBytesOutput));
  } catch (error) {
    const filePaths = req.files ? req.files.map((f) => f.path) : [];
    cleanupFiles(filePaths);
    res
      .status(500)
      .json({ error: "Lỗi khi ghép file", details: error.message });
  }
});

// ==========================================
// 4. API: Chèn Hình Ảnh vào PDF
// ==========================================
app.post(
  "/api/pdf/insert-image",
  upload.fields([
    { name: "pdf", maxCount: 1 },
    { name: "image", maxCount: 1 },
  ]),
  async (req, res) => {
    if (!req.files || !req.files["pdf"] || !req.files["image"]) {
      return res
        .status(400)
        .json({ error: "Vui lòng upload cả file PDF và file hình ảnh!" });
    }

    try {
      const pdfPath = req.files["pdf"][0].path;
      const imagePath = req.files["image"][0].path;
      // Nhận số trang người dùng muốn chèn vào sau (Mặc định là chèn sau trang 1 nếu không nhập)
      const afterPage = parseInt(req.body.afterPage) || 1;

      // Đọc file lên bộ nhớ
      const pdfBytesInput = fs.readFileSync(pdfPath);
      const imageBytes = fs.readFileSync(imagePath);

      const pdfDoc = await PDFDocument.load(pdfBytesInput);

      // Xác định định dạng ảnh để nhúng (pdf-lib hỗ trợ PNG và JPG)
      let image;
      const mimeType = req.files["image"][0].mimetype;
      if (mimeType === "image/png") {
        image = await pdfDoc.embedPng(imageBytes);
      } else if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
        image = await pdfDoc.embedJpg(imageBytes);
      } else {
        throw new Error("Chỉ hỗ trợ file ảnh định dạng PNG hoặc JPG");
      }

      // Lấy kích thước gốc của ảnh để tạo trang PDF mới vừa khít
      const { width, height } = image.scale(1);

      // Tính toán vị trí chèn (Index trong pdf-lib đếm từ 0)
      const pageCount = pdfDoc.getPageCount();
      let insertIndex = afterPage;

      // Nếu người dùng nhập số lớn hơn tổng số trang, tự động chèn vào cuối cùng
      if (insertIndex > pageCount) insertIndex = pageCount;
      if (insertIndex < 0) insertIndex = 0;

      // Tạo một trang mới tinh tại vị trí insertIndex với kích thước bằng bức ảnh
      const newPage = pdfDoc.insertPage(insertIndex, [width, height]);

      // Vẽ bức ảnh lên toàn bộ trang mới đó
      newPage.drawImage(image, {
        x: 0,
        y: 0,
        width: width,
        height: height,
      });

      const pdfBytesOutput = await pdfDoc.save();

      // Dọn dẹp cả file PDF và file ảnh rác
      cleanupFiles([pdfPath, imagePath]);

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=pdf-with-image.pdf",
      );
      res.send(Buffer.from(pdfBytesOutput));
    } catch (error) {
      // Dọn dẹp nếu có lỗi xảy ra giữa chừng
      if (req.files["pdf"]) cleanupFiles([req.files["pdf"][0].path]);
      if (req.files["image"]) cleanupFiles([req.files["image"][0].path]);
      res
        .status(500)
        .json({ error: "Lỗi khi chèn ảnh", details: error.message });
    }
  },
);

app.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});
