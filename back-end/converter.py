import sys
from pdf2docx import Converter

# Hàm xử lý chuỗi "1, 3-5" thành danh sách index trang (Python đếm từ 0)
def parse_pages(pages_str):
    if not pages_str or pages_str.strip() == "" or pages_str.strip() == "all":
        return None
    
    pages = []
    try:
        for part in pages_str.split(','):
            if '-' in part:
                start, end = part.split('-')
                # Trừ 1 vì Python tính trang đầu tiên là số 0
                pages.extend(range(int(start)-1, int(end)))
            else:
                pages.append(int(part)-1)
        # Loại bỏ các trang trùng lặp và sắp xếp lại
        return sorted(list(set(pages)))
    except:
        return None # Nếu người dùng nhập sai format, mặc định chuyển đổi tất cả

def convert_pdf_to_word(pdf_path, docx_path, pages_str):
    try:
        cv = Converter(pdf_path)
        pages_list = parse_pages(pages_str)
        
        if pages_list:
            # Chuyển đổi các trang được chỉ định
            cv.convert(docx_path, pages=pages_list)
        else:
            # Chuyển đổi toàn bộ
            cv.convert(docx_path, start=0, end=None)
            
        cv.close()
        print("SUCCESS")
    except Exception as e:
        print(f"ERROR: {str(e)}")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("ERROR: Missing arguments")
        sys.exit(1)
        
    pdf_file = sys.argv[1]
    docx_file = sys.argv[2]
    # Nhận tham số thứ 3 (chọn trang), nếu không có thì mặc định là "all"
    pages_str = sys.argv[3] if len(sys.argv) > 3 else "all"
    
    convert_pdf_to_word(pdf_file, docx_file, pages_str)