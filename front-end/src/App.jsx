import React, { useState, useEffect } from "react";
import {
  Upload,
  Button,
  message,
  Typography,
  Input,
  Tabs,
  Divider,
} from "antd";
import {
  InboxOutlined,
  FileWordOutlined,
  EyeOutlined,
  BgColorsOutlined,
  FilePdfOutlined,
  PictureOutlined,
} from "@ant-design/icons";
import axios from "axios";
import "./App.scss";

const { Dragger } = Upload;
const { Title, Text } = Typography;

function App() {
  // ==========================================
  // STATE CHO TAB 1: CHUYỂN ĐỔI SANG WORD
  // ==========================================
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);
  const [pageSelection, setPageSelection] = useState("");

  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setPdfPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setPdfPreviewUrl(null);
    }
  }, [file]);

  const handleConvertWord = async () => {
    if (!file) return message.warning("Vui lòng chọn file PDF!");
    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    if (pageSelection) formData.append("pages", pageSelection);

    try {
      const response = await axios.post(
        "http://localhost:3000/api/pdf/convert-to-word",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          responseType: "blob",
        },
      );
      triggerDownload(
        response.data,
        file.name.replace(".pdf", "_converted.docx"),
      );
      message.success("Chuyển đổi Word thành công!");
    } catch (error) {
      message.error("Lỗi chuyển đổi Word!");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // STATE CHO TAB 2: THÊM WATERMARK
  // ==========================================
  const [watermarkFile, setWatermarkFile] = useState(null);
  const [watermarkText, setWatermarkText] = useState("BẢN QUYỀN");
  const [watermarkLoading, setWatermarkLoading] = useState(false);

  const handleAddWatermark = async () => {
    if (!watermarkFile)
      return message.warning("Vui lòng chọn file PDF cần đóng dấu!");
    if (!watermarkText.trim())
      return message.warning("Vui lòng nhập nội dung Watermark!");

    setWatermarkLoading(true);
    const formData = new FormData();
    formData.append("file", watermarkFile);
    formData.append("text", watermarkText);

    try {
      // Gọi API thêm watermark
      const response = await axios.post(
        "http://localhost:3000/api/pdf/watermark",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          responseType: "blob", // Quan trọng: Nhận file PDF trả về
        },
      );

      triggerDownload(
        response.data,
        watermarkFile.name.replace(".pdf", "_watermarked.pdf"),
      );
      message.success("Đóng dấu bản quyền thành công!");
      setWatermarkFile(null); // Reset sau khi xong
    } catch (error) {
      message.error("Lỗi khi thêm Watermark!");
    } finally {
      setWatermarkLoading(false);
    }
  };

  // ==========================================
  // STATE CHO TAB 3: CHÈN ẢNH VÀO PDF
  // ==========================================
  const [insertPdfFile, setInsertPdfFile] = useState(null);
  const [insertImageFile, setInsertImageFile] = useState(null);
  const [afterPage, setAfterPage] = useState("1"); // Khởi tạo mặc định là 6 như bạn muốn
  const [insertLoading, setInsertLoading] = useState(false);

  const handleInsertImage = async () => {
    if (!insertPdfFile) return message.warning("Vui lòng chọn file PDF!");
    if (!insertImageFile)
      return message.warning("Vui lòng chọn file hình ảnh (PNG/JPG)!");
    if (!afterPage)
      return message.warning(
        "Vui lòng nhập vị trí trang muốn chèn ảnh sau đó!",
      );

    setInsertLoading(true);
    const formData = new FormData();
    formData.append("pdf", insertPdfFile);
    formData.append("image", insertImageFile);
    formData.append("afterPage", afterPage);

    try {
      const response = await axios.post(
        "http://localhost:3000/api/pdf/insert-image",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
          responseType: "blob",
        },
      );

      triggerDownload(
        response.data,
        insertPdfFile.name.replace(".pdf", "_inserted.pdf"),
      );
      message.success("Chèn ảnh thành công!");

      // Reset lại file
      setInsertPdfFile(null);
      setInsertImageFile(null);
    } catch (error) {
      message.error(error.response?.data?.error || "Lỗi khi chèn ảnh!");
    } finally {
      setInsertLoading(false);
    }
  };

  // Hàm tiện ích cấu hình upload ảnh
  const getImageUploadProps = (setFileState) => ({
    name: "file",
    multiple: false,
    accept: "image/png, image/jpeg",
    showUploadList: false,
    beforeUpload: (selectedFile) => {
      const isJpgOrPng =
        selectedFile.type === "image/jpeg" || selectedFile.type === "image/png";
      if (!isJpgOrPng) {
        message.error("Bạn chỉ có thể tải lên file JPG hoặc PNG!");
        return Upload.LIST_IGNORE;
      }
      setFileState(selectedFile);
      return false;
    },
  });

  // ==========================================
  // HÀM TIỆN ÍCH: XỬ LÝ TẢI FILE VỀ MÁY
  // ==========================================
  const triggerDownload = (blobData, filename) => {
    const url = window.URL.createObjectURL(new Blob([blobData]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  // Cấu hình chung cho component kéo thả upload
  const getUploadProps = (setFileState) => ({
    name: "file",
    multiple: false,
    accept: "application/pdf",
    showUploadList: false,
    beforeUpload: (selectedFile) => {
      if (selectedFile.size / 1024 / 1024 > 50) {
        message.error("File PDF phải nhỏ hơn 50MB!");
        return Upload.LIST_IGNORE;
      }
      setFileState(selectedFile);
      return false;
    },
  });

  // ==========================================
  // GIAO DIỆN (RENDER)
  // ==========================================
  const items = [
    {
      key: "1",
      label: "Chuyển sang Word",
      children: (
        <div className="tab-content">
          {!file ? (
            <Dragger {...getUploadProps(setFile)}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">
                Kéo thả file PDF cần chuyển Word vào đây
              </p>
            </Dragger>
          ) : (
            <div className="preview-section">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "10px",
                }}
              >
                <Text strong>
                  <EyeOutlined /> Đang xem: {file.name}
                </Text>
                <Button danger size="small" onClick={() => setFile(null)}>
                  Hủy file
                </Button>
              </div>
              <iframe
                src={pdfPreviewUrl}
                title="PDF Preview"
                style={{
                  width: "100%",
                  height: "300px",
                  border: "1px solid #ccc",
                  borderRadius: "8px",
                  marginBottom: "16px",
                }}
              />
              <div style={{ textAlign: "left", marginBottom: "20px" }}>
                <Text strong>Chọn trang cần chuyển (Tùy chọn):</Text>
                <Input
                  placeholder="VD: 1, 3-5"
                  value={pageSelection}
                  onChange={(e) => setPageSelection(e.target.value)}
                  style={{ marginTop: "8px" }}
                />
              </div>
              <Button
                type="primary"
                icon={<FileWordOutlined />}
                size="large"
                onClick={handleConvertWord}
                loading={loading}
                block
              >
                {loading ? "Đang xử lý..." : "Chuyển đổi sang Word"}
              </Button>
            </div>
          )}
        </div>
      ),
    },
    {
      key: "2",
      label: "Thêm Watermark",
      children: (
        <div className="tab-content" style={{ textAlign: "left" }}>
          {!watermarkFile ? (
            <Dragger {...getUploadProps(setWatermarkFile)}>
              <p className="ant-upload-drag-icon">
                <BgColorsOutlined />
              </p>
              <p className="ant-upload-text">
                Kéo thả file PDF cần đóng dấu vào đây
              </p>
            </Dragger>
          ) : (
            <div className="watermark-settings">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "20px",
                }}
              >
                <Text strong>
                  <EyeOutlined /> Đã chọn: {watermarkFile.name}
                </Text>
                <Button
                  danger
                  size="small"
                  onClick={() => setWatermarkFile(null)}
                >
                  Hủy file
                </Button>
              </div>

              <Text strong>Nhập chữ muốn đóng dấu (Watermark Text):</Text>
              <Input
                size="large"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="Ví dụ: TÀI LIỆU MẬT"
                style={{ marginTop: "8px", marginBottom: "24px" }}
              />

              <Button
                type="primary"
                icon={<BgColorsOutlined />}
                size="large"
                onClick={handleAddWatermark}
                loading={watermarkLoading}
                block
              >
                {watermarkLoading ? "Đang đóng dấu..." : "Đóng dấu & Tải về"}
              </Button>
            </div>
          )}
        </div>
      ),
    },
    {
      key: "3",
      label: "Chèn Hình Ảnh",
      children: (
        <div className="tab-content" style={{ textAlign: "left" }}>
          <div style={{ display: "flex", gap: "20px", marginBottom: "34px" }}>
            {/* Cột 1: Upload PDF */}
            <div style={{ flex: 1 }}>
              <Text strong style={{ display: "block", marginBottom: "8px" }}>
                1. Tải lên File PDF gốc:
              </Text>
              {!insertPdfFile ? (
                <Dragger
                  {...getUploadProps(setInsertPdfFile)}
                  style={{ padding: "20px 0" }}
                >
                  <p className="ant-upload-drag-icon">
                    <FilePdfOutlined />
                  </p>
                  <p className="ant-upload-text" style={{ fontSize: "14px" }}>
                    Chọn file PDF
                  </p>
                </Dragger>
              ) : (
                <div
                  style={{
                    border: "1px solid #1890ff",
                    padding: "16px",
                    borderRadius: "8px",
                    background: "#e6f7ff",
                  }}
                >
                  <Text strong>
                    <FilePdfOutlined /> {insertPdfFile.name}
                  </Text>
                  <Button
                    danger
                    size="small"
                    style={{ marginTop: "8px", display: "block" }}
                    onClick={() => setInsertPdfFile(null)}
                  >
                    Thay đổi PDF
                  </Button>
                </div>
              )}
            </div>

            {/* Cột 2: Upload Ảnh */}
            <div style={{ flex: 1 }}>
              <Text strong style={{ display: "block", marginBottom: "8px" }}>
                2. Tải lên Ảnh muốn chèn (PNG/JPG):
              </Text>
              {!insertImageFile ? (
                <Dragger
                  {...getImageUploadProps(setInsertImageFile)}
                  style={{ padding: "20px 0" }}
                >
                  <p className="ant-upload-drag-icon">
                    <PictureOutlined />
                  </p>
                  <p className="ant-upload-text" style={{ fontSize: "14px" }}>
                    Chọn file Ảnh
                  </p>
                </Dragger>
              ) : (
                <div
                  style={{
                    border: "1px solid #52c41a",
                    padding: "16px",
                    borderRadius: "8px",
                    background: "#f6ffed",
                  }}
                >
                  <Text strong>
                    <PictureOutlined /> {insertImageFile.name}
                  </Text>
                  <Button
                    danger
                    size="small"
                    style={{ marginTop: "8px", display: "block" }}
                    onClick={() => setInsertImageFile(null)}
                  >
                    Thay đổi Ảnh
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div style={{ margin: "24px 0" }}>
            <Text strong>3. Bạn muốn chèn ảnh này vào SAU trang số mấy?</Text>
            <Input
              type="number"
              size="large"
              min="0"
              value={afterPage}
              onChange={(e) => setAfterPage(e.target.value)}
              placeholder="Ví dụ: 6"
              style={{ marginTop: "8px", width: "100%" }}
            />
            <Text
              type="secondary"
              style={{ fontSize: "12px", display: "block", marginTop: "4px" }}
            >
              (Nhập số 0 nếu muốn chèn làm trang bìa đầu tiên)
            </Text>
          </div>

          <Button
            type="primary"
            icon={<PictureOutlined />}
            size="large"
            onClick={handleInsertImage}
            loading={insertLoading}
            block
          >
            {insertLoading ? "Đang xử lý..." : "Chèn Ảnh & Tải Về"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="app-container">
      <div className="converter-card" style={{ maxWidth: "800px" }}>
        <Title level={2}>Bộ Công Cụ PDF Siêu Tốc</Title>
        <Text
          type="secondary"
          style={{ display: "block", marginBottom: "24px" }}
        >
          Xử lý PDF hoàn toàn miễn phí và bảo mật
        </Text>

        <Tabs defaultActiveKey="1" items={items} centered size="large" />
      </div>
    </div>
  );
}

export default App;
